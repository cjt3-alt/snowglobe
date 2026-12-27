import { formatSnowfall, formatTemp, formatWind, type Block, type Units } from '@snowglobe/shared';
import { localDate } from './format.ts';

const HOUR = 3_600_000;
export const AHEAD_HOURS = 48;
export const startOf = (b: Block) => Date.parse(b.from);
export const endOf = (b: Block) => startOf(b) + b.hours * HOUR;

/** The blocks that touch the next 48 hours. A file can be a day old, so blocks that are over are dropped. */
export const nextBlocks = (blocks: Block[], now: number) => blocks.filter((b) => endOf(b) > now && startOf(b) < now + AHEAD_HOURS * HOUR);

/** "8 AM", "noon", "midnight", and "7:30 AM" where the clock is half an hour off. */
export function clock(ms: number, tz: string): string {
  const t = new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', minute: '2-digit' }).format(ms).replace(/\s/g, ' ').replace(':00', '');
  return t === '12 AM' ? 'midnight' : t === '12 PM' ? 'noon' : t;
}
export function dayName(ms: number, tz: string, now: number, weekday: 'short' | 'long' = 'long'): string {
  if (localDate(tz, new Date(ms)) === localDate(tz, new Date(now))) return 'today';
  return new Intl.DateTimeFormat('en-US', { weekday, timeZone: tz }).format(ms);
}
/** "Friday, 8 PM to midnight". An end at midnight still belongs to the day before. */
export function span(from: number, to: number, tz: string, now: number): string {
  const a = dayName(from, tz, now), b = dayName(to - 1, tz, now);
  if (from <= now) return `between now and ${a === b ? '' : `${b} `}${clock(to, tz)}`;
  return a === b ? `${a}, ${clock(from, tz)} to ${clock(to, tz)}` : `${a} ${clock(from, tz)} to ${b} ${clock(to, tz)}`;
}

/** The shortest run of blocks that holds at least 60% of the snow. Of two equally short, the snowier. */
export function heaviest(cm: number[]): { from: number; to: number } | null {
  const total = cm.reduce((a, b) => a + b, 0);
  if (total <= 0) return null;
  for (let len = 1; len <= cm.length; len++) {
    let best = -1, most = 0;
    for (let i = 0; i + len <= cm.length; i++) {
      const sum = cm.slice(i, i + len).reduce((a, b) => a + b, 0);
      if (sum > most) { most = sum; best = i; }
    }
    if (most >= total * 0.6 - 1e-9) return { from: best, to: best + len - 1 };
  }
  return null;
}

const mean = (list: Block[], field: 'tempC' | 'windKmh') =>
  list.some((b) => b[field] === null) ? null : list.reduce((sum, b) => sum + b[field]! * b.hours, 0) / list.reduce((sum, b) => sum + b.hours, 0);

/** When it snows and what it is like then, in words. `shown` comes from nextBlocks and is not empty. */
export function whenSentence(shown: Block[], tz: string, units: Units, now: number): string {
  // The last block can run a few hours past the 48, so the end is named and not called "48 hours".
  const last = endOf(shown.at(-1)!), short = last < now + AHEAD_HOURS * HOUR ? ', where this forecast ends' : '';
  const period = `before ${clock(last, tz)} ${dayName(last - 1, tz, now)}${short}`;
  if (shown.some((b) => b.cm === null)) return `Part of the snow forecast is missing, so there is no total.`;
  const cm = shown.map((b) => b.cm!), total = cm.reduce((a, b) => a + b, 0), run = heaviest(cm);
  if (!run) return `No snow forecast ${period}.`;
  const text = formatSnowfall(total, units), amount = text.startsWith('under') ? `U${text.slice(1)} of snow` : `About ${text} of snow`;
  const most = shown.slice(run.from, run.to + 1);
  if (most.length > shown.length / 2) return `${amount} ${period}, spread over most of that time.`;
  const temp = mean(most, 'tempC'), wind = mean(most, 'windKmh');
  const air = `${temp === null ? '' : `, around ${formatTemp(temp, units)}`}${wind === null ? '' : `${temp === null ? ',' : ''} with ${formatWind(wind, units)} wind`}`;
  return `${amount} ${period}. Most of it ${span(startOf(most[0]!), endOf(most.at(-1)!), tz, now)}${air}.`;
}
