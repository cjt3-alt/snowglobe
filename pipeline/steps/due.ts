import { localDay, type Place, type ResortIndex } from '@snowglobe/shared';

const HOUR = 3_600_000;
/** A little under 12 and 24 hours, so an hourly check lands on the same hour every time. */
export const WEATHER_EVERY = { 1: 11.5 * HOUR, 2: 11.5 * HOUR, 3: 23.5 * HOUR } as const;
/** With the focus switch on, every resort is read four times a day. */
export const FOCUS_EVERY = 5.5 * HOUR;
export const STATIONS_EVERY = 2.5 * HOUR;
export const RESORTS_EVERY = 7 * 24 * HOUR - HOUR / 2;
/** Older than this counts as not covered. */
export const COVERED = 36 * HOUR;

/** Resorts whose weather is due, most overdue first, bigger resorts first among equals. */
export function dueWeather(resorts: ResortIndex[], times: Map<string, number>, now: number, focus = false): ResortIndex[] {
  const late = (r: ResortIndex) => { const at = times.get(r.key); return at === undefined ? Infinity : (now - at) / (focus ? FOCUS_EVERY : WEATHER_EVERY[r.tier]); };
  return resorts.map((r) => ({ r, late: late(r) })).filter((x) => x.late >= 1)
    .sort((a, b) => (a.late === b.late ? a.r.tier - b.r.tier : b.late - a.late)).map((x) => x.r);
}
/**
 * Whether to read a resort's own page now (SPEC.md 4.5.1): at most hourly from 5 am to 6 pm its time, or once if it was not tried yet today.
 * A site that refused us today is left alone until tomorrow.
 * Never from June to October.
 */
export function reportDue(triedAt: number | undefined, now: number, tz: string, refused = false): boolean {
  const today = localDay(now, tz), month = +today.slice(5, 7);
  if (month >= 6 && month <= 10) return false;
  if (triedAt === undefined || localDay(triedAt, tz) !== today) return true;
  if (refused) return false;
  const hour = +new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', hourCycle: 'h23' }).format(now);
  return hour >= 5 && hour < 18 && now - triedAt >= 55 * 60_000;
}
/** The heights read at a resort, mid-mountain first. Each is one call. Without focus only tier 1 has a summit point. */
export const places = (r: ResortIndex, focus = false): Place[] => (focus ? ['mid', 'summit', 'base'] : r.tier === 1 ? ['mid', 'summit'] : ['mid']);
export const cost = (r: ResortIndex, focus = false) => places(r, focus).length;

/** Groups resorts into requests of at most `max` points, never splitting a resort. */
export function batches(resorts: ResortIndex[], max: number, focus = false): ResortIndex[][] {
  const out: ResortIndex[][] = [];
  let points = Infinity;
  for (const r of resorts) {
    if (points + cost(r, focus) > max) { out.push([]); points = 0; }
    out.at(-1)!.push(r);
    points += cost(r, focus);
  }
  return out;
}

/**
 * The time the app may claim for the whole file. A station update must not make old weather look new,
 * so this is the age that 90% of the twice-a-day resorts beat.
 */
export function dataTime(resorts: ResortIndex[], times: Map<string, number>): number {
  const at = resorts.filter((r) => r.tier < 3).map((r) => times.get(r.key) ?? 0).sort((a, b) => a - b);
  return at[Math.floor(at.length * 0.1)] ?? 0;
}
