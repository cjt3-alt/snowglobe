import { cmToIn, formatSnowfall, type Hours, type Overnight, type Place, type Reading, type SeasonFile, type SnowSummary, type Units } from '@snowglobe/shared';
import { nextSentence } from './answer.ts';
import { localDate } from './format.ts';

const HOUR = 3_600_000;

/** "10 am", "noon", "midnight", and "7:30 am" where the clock is half an hour off. */
export function hourName(ms: number, tz: string): string {
  const t = new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', minute: '2-digit' }).format(ms).replace(/\s/g, ' ').replace(':00', '').toLowerCase();
  return t === '12 am' ? 'midnight' : t === '12 pm' ? 'noon' : t;
}
/** "at 10 am", "yesterday at 10 am", "Tuesday at 10 am" or "on December 22". */
export function when(iso: string, tz: string, now: number): string {
  const ms = Date.parse(iso), day = localDate(tz, new Date(ms));
  if (day === localDate(tz, new Date(now))) return `at ${hourName(ms, tz)}`;
  if (day === localDate(tz, new Date(now - 24 * HOUR))) return `yesterday at ${hourName(ms, tz)}`;
  if (now - ms < 6 * 24 * HOUR) return `${new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'long' }).format(ms)} at ${hourName(ms, tz)}`;
  return `on ${new Intl.DateTimeFormat('en-US', { timeZone: tz, month: 'long', day: 'numeric' }).format(ms)}`;
}

/** An amount the way it is said in a sentence: "13 inches", "1 inch", "under an inch". */
export function said(cm: number | null, units: Units): string {
  const t = formatSnowfall(cm, units);
  return units === 'metric' || cm === null ? t : t === 'under 1 in' ? 'under an inch' : t === '1 in' ? '1 inch' : t.replace(/ in$/, ' inches');
}

/** Snow that rounds to at least 1 inch. Less is not worth the big number. */
const WORTH_CM = 1.27;
export interface NewSnow { label: string; /** In a sentence: "fell overnight". */ said: string; reading: Reading; }
/** Last night only counts on the morning after it. */
export const lastNight = (s: SnowSummary, tz: string, now: number): Overnight | null =>
  s.overnight && localDate(tz, new Date(Date.parse(s.overnight.to))) === localDate(tz, new Date(now)) ? s.overnight : null;

/** Every stretch of time we have, shortest first, and the one that leads the page: the shortest with snow in it. */
export function newSnow(s: SnowSummary, tz: string, now: number): { lead: NewSnow | null; rest: NewSnow[] } {
  const night = lastNight(s, tz, now), all: NewSnow[] = [
    ...(night ? [{ label: 'overnight, since 4 pm', said: 'fell overnight', reading: night }] : []),
    { label: 'in the last 24 hours', said: 'fell in the last day', reading: s.new24 },
    { label: 'in the last 2 days', said: 'fell in the last 2 days', reading: s.new48 },
    { label: 'in the last 3 days', said: 'fell in the last 3 days', reading: s.new72 },
  ];
  const known = all.filter((x) => x.reading.value !== null);
  const lead = known.find((x) => x.reading.value! >= WORTH_CM) ?? known.at(-1) ?? null;
  return { lead, rest: all.filter((x) => x !== lead) };
}

/** The page's one-sentence answer: what fell, then what is coming. */
export function answer(s: SnowSummary, days: { date: string; cm: number | null }[] | null, tz: string, now: number, units: Units): string {
  const { lead } = newSnow(s, tz, now);
  let past = 'There is no reading of new snow right now.';
  if (lead) {
    const { value, kind } = lead.reading, text = said(value, units), about = kind === 'modeled' ? 'about ' : '';
    past = value === 0 ? `${kind === 'modeled' ? 'Probably no' : 'No'} new snow ${lead.label}.` : text.startsWith('under') ? `Only ${text} ${lead.said}.` : `${about}${text} ${lead.said}.`;
    past = past[0]!.toUpperCase() + past.slice(1);
  }
  return days ? `${past} ${nextSentence(days, localDate(tz, new Date(now)), units, said)}` : past;
}

export interface HourRow { at: number; now: boolean; tempC: Partial<Record<Place, number | null>>; windKmh: number | null; gustKmh: number | null; /** Snow in the 2 hours before. */ cm: number | null }
export interface SkiDay { tomorrow: boolean; places: { place: Place; elevationM: number }[]; rows: HourRow[] }
/** The lifts' day in steps of 2 hours, 8 am to 4 pm: today until 4 pm, then tomorrow. Null when the file does not reach it. */
export function skiDay(h: Hours, tz: string, now: number): SkiDay | null {
  const from = Date.parse(h.from), n = h.places[0]?.cm.length ?? 0, top = h.places.find((p) => p.place === 'summit') ?? h.places.at(-1), mid = h.places.find((p) => p.place === 'mid') ?? top;
  if (!top || !mid) return null;
  const hour = (ms: number) => Number(new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', hourCycle: 'h23' }).format(ms));
  const tomorrow = hour(now) >= 16, day = localDate(tz, new Date(now + (tomorrow ? 24 * HOUR : 0))), rows: HourRow[] = [];
  // Item i ends at from + (i + 1) hours, and temperature and wind are those at its end.
  for (let i = 0; i < n; i++) {
    const at = from + (i + 1) * HOUR;
    if (localDate(tz, new Date(at)) !== day || ![8, 10, 12, 14, 16].includes(hour(at))) continue;
    const a = mid.cm[i - 1], b = mid.cm[i];
    rows.push({ at, now: false, tempC: Object.fromEntries(h.places.map((p) => [p.place, p.tempC[i] ?? null])), windKmh: top.windKmh[i] ?? null, gustKmh: top.gustKmh[i] ?? null, cm: a == null || b == null ? null : a + b });
  }
  if (!rows.length) return null;
  const current = rows.findLast((r) => r.at <= now);
  if (current && !tomorrow) current.now = true;
  const order: Place[] = ['summit', 'mid', 'base'];
  return { tomorrow, places: order.flatMap((k) => h.places.filter((p) => p.place === k).map(({ place, elevationM }) => ({ place, elevationM }))), rows };
}

export interface Season { kind: 'station' | 'modeled'; sourceName: string; days: { date: string; cm: number | null; depthCm: number | null }[]; /** Null when over 10% of the days are not known. */ total: number | null; missing: number; best: { date: string; cm: number } | null }
/** The sensor's season where it knows most days, otherwise the model's. Never the two together. */
export function seasonOf(f: SeasonFile): Season | null {
  const known = (days: { cm: number | null }[]) => days.filter((d) => d.cm !== null).length;
  const station = f.station && known(f.station.days) >= f.station.days.length * 0.9 ? f.station : null, from = station ?? f.modeled ?? f.station;
  if (!from?.days.length) return null;
  const days = from.days.map((d) => ({ date: d.date, cm: d.cm, depthCm: 'depthCm' in d ? (d.depthCm as number | null) : null })), missing = days.length - known(days);
  const best = days.reduce<{ date: string; cm: number } | null>((b, d) => (d.cm !== null && d.cm > (b?.cm ?? 0) ? { date: d.date, cm: d.cm } : b), null);
  return { kind: from === f.modeled ? 'modeled' : 'station', sourceName: from.sourceName, days, missing, best, total: missing > days.length * 0.1 ? null : days.reduce((n, d) => n + (d.cm ?? 0), 0) };
}
export const dayTitle = (date: string, style: 'long' | 'short' = 'long') => new Intl.DateTimeFormat('en-US', { month: style, day: 'numeric', timeZone: 'UTC' }).format(new Date(`${date}T12:00:00Z`));
export const whole = (cm: number, units: Units) => Math.round(units === 'imperial' ? cmToIn(cm) : cm);
export const windOf = (kmh: number, units: Units) => (units === 'imperial' ? `${Math.round(kmh / 1.609344)} mph` : `${Math.round(kmh)} km/h`);
