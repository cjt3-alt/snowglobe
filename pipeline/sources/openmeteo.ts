import { z } from 'zod';
import type { Block, Conditions, Hours, Overnight, Place, Reading, ResortDetail } from '@snowglobe/shared';
import { mToCm } from '@snowglobe/shared';
import { getJson } from '../http.ts';

const HOST = process.env.OPEN_METEO_HOST ?? 'https://api.open-meteo.com';
const KEY = process.env.OPEN_METEO_API_KEY;
export const BATCH = 50;
const LOCATIONS_PER_MIN = 400;
const HOUR = 3_600_000;

const Series = z.array(z.number().nullable());
const UNITS = { snowfall: 'cm', snow_depth: 'm', temperature_2m: '°C', wind_speed_10m: 'km/h', wind_gusts_10m: 'km/h', freezing_level_height: 'm' } as const;
const Location = z.object({
  elevation: z.number(),
  hourly_units: z.record(z.string(), z.string()),
  hourly: z.object({ time: z.array(z.string()), snowfall: Series, snow_depth: Series, temperature_2m: Series, wind_speed_10m: Series, wind_gusts_10m: Series, freezing_level_height: Series, weather_code: Series }),
}).superRefine((loc, ctx) => {
  for (const [name, unit] of Object.entries(UNITS)) {
    const got = loc.hourly_units[name];
    // Regional models lack some variables (no freezing level in Scandinavia). Those come as unit "undefined" and all nulls.
    if (got !== unit && !(got === 'undefined' && loc.hourly[name as keyof typeof UNITS].every((v) => v === null))) ctx.addIssue({ code: 'custom', message: `${name} is in ${got}, expected ${unit}` });
  }
});
export type OpenMeteoLocation = z.infer<typeof Location>;
/** Many coordinates return an array, one returns a bare object. */
export const parseOpenMeteo = (json: unknown): OpenMeteoLocation[] =>
  z.array(Location).parse(Array.isArray(json) ? json : [json]);

/** Null for each location that does not parse. Throws when none does, because then the format itself has changed. */
export function parseEach(all: unknown[]): (OpenMeteoLocation | null)[] {
  const parsed = all.map((x) => Location.safeParse(x)), bad = parsed.find((p) => !p.success);
  if (bad && parsed.every((p) => !p.success)) throw new Error(`Open-Meteo format: ${bad.error!.issues[0]!.message}`);
  return parsed.map((p) => p.data ?? null);
}

/** Last completed hour. Open-Meteo stamps a value with the END of the hour it covers. */
export const lastCompletedHour = (now: Date) => new Date(Math.floor(now.getTime() / HOUR) * HOUR);

/** Sum of `hours` hourly values ending `end` (inclusive). Null if over 10% are missing. */
export function sumWindow(time: string[], values: (number | null)[], end: Date, hours: number) {
  const byTime = new Map(time.map((t, i) => [Date.parse(`${t}:00Z`), values[i] ?? null]));
  let sum = 0, missing = 0;
  for (let h = 0; h < hours; h++) {
    const v = byTime.get(end.getTime() - h * HOUR) ?? null;
    if (v === null) missing++; else sum += v;
  }
  return { value: missing > hours * 0.1 ? null : +sum.toFixed(2), missing };
}

export function modeledReadings(loc: OpenMeteoLocation, now: Date) {
  const end = lastCompletedHour(now);
  const { time, snowfall, snow_depth } = loc.hourly;
  const base = { kind: 'modeled' as const, sourceName: 'Open-Meteo', observedAt: end.toISOString(), elevationM: loc.elevation };
  const snow = (hours: number, at = end): Reading => {
    const { value, missing } = sumWindow(time, snowfall, at, hours);
    return { ...base, value, ...(missing ? { note: `${missing} of ${hours} hours missing` } : {}) };
  };
  const i = time.indexOf(end.toISOString().slice(0, 16));
  const depth = i < 0 ? null : (snow_depth[i] ?? null);
  return {
    new24: snow(24), new48: snow(48), new72: snow(72),
    next72: snow(72, new Date(end.getTime() + 72 * HOUR)),
    depth: { ...base, value: depth === null ? null : +mToCm(depth).toFixed(1) } satisfies Reading,
  };
}

/** Conditions at the last completed hour. */
export function conditionsAt(loc: OpenMeteoLocation, elevationM: number, now: Date): Conditions {
  const end = lastCompletedHour(now), i = loc.hourly.time.indexOf(end.toISOString().slice(0, 16)), h = loc.hourly;
  const at = (s: (number | null)[]) => (i < 0 ? null : (s[i] ?? null));
  return { elevationM: Math.round(elevationM), observedAt: end.toISOString(), tempC: at(h.temperature_2m), windKmh: at(h.wind_speed_10m), gustKmh: at(h.wind_gusts_10m), freezingM: at(h.freezing_level_height), weatherCode: at(h.weather_code) };
}

/** Snow per local calendar day, starting with the rest of today. A day with over 10% of its hours missing is null. */
export function forecastDays(loc: OpenMeteoLocation, tz: string, now: Date, count = 7): ResortDetail['forecast']['days'] {
  const local = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' });
  const end = lastCompletedHour(now).getTime(), days = new Map<string, { sum: number; hours: number; missing: number }>();
  loc.hourly.time.forEach((t, i) => {
    const ms = Date.parse(`${t}:00Z`);
    if (ms <= end) return;
    // The value covers the hour that ENDS at t, so midnight belongs to the day before.
    const date = local.format(ms - HOUR / 2), d = days.get(date) ?? { sum: 0, hours: 0, missing: 0 }, v = loc.hourly.snowfall[i] ?? null;
    d.hours++;
    if (v === null) d.missing++; else d.sum += v;
    days.set(date, d);
  });
  return [...days].slice(0, count).map(([date, d]) => ({ date, cm: d.missing > d.hours * 0.1 ? null : +d.sum.toFixed(2), ...liftHours(loc, tz, end, date) }));
}
/** The warmest hour and strongest gust from 8 am to 4 pm on one local day, counting only hours still to come. */
function liftHours(loc: OpenMeteoLocation, tz: string, end: number, date: string): { highC: number | null; gustKmh: number | null } {
  const f = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' }), at: number[] = [];
  const noon = Date.parse(`${date}T12:00:00Z`);
  loc.hourly.time.forEach((t, i) => {
    const ms = Date.parse(`${t}:00Z`);
    if (ms <= end || Math.abs(ms - noon) > 24 * HOUR) return;
    const p = Object.fromEntries(f.formatToParts(ms).map((x) => [x.type, x.value])), hour = Number(p.hour);
    if (`${p.year}-${p.month}-${p.day}` === date && hour > 8 && hour <= 16) at.push(i);
  });
  const most = (series: (number | null)[]) => { const known = at.flatMap((i) => series[i] ?? []); return !at.length || at.length - known.length > at.length * 0.1 ? null : +Math.max(...known).toFixed(1); };
  return { highC: most(loc.hourly.temperature_2m), gustKmh: most(loc.hourly.wind_gusts_10m) };
}

export const BLOCK_HOURS = 4;
/** The app shows 48 hours from whenever it is opened, and the smallest resorts refresh once a day, so keep enough for a day-old file. */
const BLOCKS_AHEAD = 76;
/**
 * The coming hours in blocks cut at 0, 4, 8, 12, 16 and 20 local time, so 8 to 12 and 12 to 4 are the ski day.
 * The first holds only what is left of its four hours. In each block, a value with over 10% of its hours missing is null.
 */
export function forecastBlocks(loc: OpenMeteoLocation, tz: string, now: Date): Block[] {
  const local = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' });
  const end = lastCompletedHour(now).getTime(), h = loc.hourly, blocks = new Map<string, { from: number; at: number[] }>();
  h.time.forEach((t, i) => {
    const ms = Date.parse(`${t}:00Z`);
    if (ms <= end) return;
    // A value covers the hour that ENDS at t, so its middle says which block it is in.
    const p = Object.fromEntries(local.formatToParts(ms - HOUR / 2).map((x) => [x.type, x.value]));
    const key = `${p.year}-${p.month}-${p.day} ${Math.floor(Number(p.hour) / BLOCK_HOURS)}`, b = blocks.get(key) ?? { from: ms - HOUR, at: [] };
    b.at.push(i);
    blocks.set(key, b);
  });
  return [...blocks.values()].filter((b) => b.from < end + BLOCKS_AHEAD * HOUR).map(({ from, at }) => {
    const over = (series: (number | null)[], reduce: (known: number[]) => number, digits = 1) => {
      const known = at.flatMap((i) => series[i] ?? []);
      return at.length - known.length > at.length * 0.1 ? null : +reduce(known).toFixed(digits);
    };
    const sum = (v: number[]) => v.reduce((a, b) => a + b, 0), mean = (v: number[]) => sum(v) / v.length;
    return { from: new Date(from).toISOString(), hours: at.length, cm: over(h.snowfall, sum, 2), tempC: over(h.temperature_2m, mean), windKmh: over(h.wind_speed_10m, mean), gustKmh: over(h.wind_gusts_10m, (v) => Math.max(...v)) };
  });
}

/**
 * Last night in local time: 4 pm yesterday to 8 am today, or to the last completed hour when it is earlier than that.
 * `endOfTomorrow` closes the hour-by-hour view that starts at the same moment.
 */
export function nightWindow(tz: string, now: Date): { from: number; to: number; endOfTomorrow: number } {
  const f = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' });
  const at = (ms: number) => { const p = Object.fromEntries(f.formatToParts(ms).map((x) => [x.type, x.value])); return { day: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour) }; };
  const end = lastCompletedHour(now).getTime(), today = at(end).day;
  let from = end, to = end;
  while (!(at(from).day < today && at(from).hour === 16)) from -= HOUR;
  while (at(to).hour > 8) to -= HOUR;
  let last = end, seen = today, dates = 0;
  while (dates < 2) { last += HOUR; const { day } = at(last); if (day !== seen) { seen = day; dates++; } }
  return { from, to, endOfTomorrow: last };
}

export function modeledOvernight(loc: OpenMeteoLocation, tz: string, now: Date): Overnight {
  const { from, to } = nightWindow(tz, now), hours = (to - from) / HOUR, { value, missing } = sumWindow(loc.hourly.time, loc.hourly.snowfall, new Date(to), hours), iso = new Date(to).toISOString();
  return { value, kind: 'modeled', sourceName: 'Open-Meteo', observedAt: iso, elevationM: loc.elevation, from: new Date(from).toISOString(), to: iso, ...(missing ? { note: `${missing} of ${hours} hours missing` } : {}) };
}

export function hourlyAt(loc: OpenMeteoLocation, place: Place, elevationM: number, tz: string, now: Date): Hours {
  const { from, endOfTomorrow } = nightWindow(tz, now), h = loc.hourly, byTime = new Map(h.time.map((t, i) => [Date.parse(`${t}:00Z`), i]));
  // A value is stamped with the end of its hour.
  const at = Array.from({ length: (endOfTomorrow - from) / HOUR }, (_, i) => byTime.get(from + (i + 1) * HOUR));
  const pick = (s: (number | null)[]) => at.map((i) => (i === undefined ? null : (s[i] ?? null)));
  return { from: new Date(from).toISOString(), sourceName: 'Open-Meteo', places: [{ place, elevationM: Math.round(elevationM), cm: pick(h.snowfall), tempC: pick(h.temperature_2m), windKmh: pick(h.wind_speed_10m), gustKmh: pick(h.wind_gusts_10m) }] };
}

export interface Point { lat: number; lng: number; elevationM: number }
/**
 * One request, at most BATCH points. A location that does not parse is null, so it cannot sink the others.
 * Each location is budgeted as one call, on every attempt.
 */
export async function fetchPoints(batch: Point[], spend: (n: number) => void): Promise<(OpenMeteoLocation | null)[]> {
  const q = new URLSearchParams({
    latitude: batch.map((p) => p.lat).join(), longitude: batch.map((p) => p.lng).join(), elevation: batch.map((p) => Math.round(p.elevationM)).join(),
    hourly: 'snowfall,snow_depth,temperature_2m,wind_speed_10m,wind_gusts_10m,freezing_level_height,weather_code', past_days: '3', forecast_days: '8', timezone: 'UTC', ...(KEY ? { apikey: KEY } : {}),
  });
  const json = await getJson(`${HOST}/v1/forecast?${q}`, { before: () => spend(batch.length) }), all = Array.isArray(json) ? json : [json];
  if (all.length !== batch.length) throw new Error(`Open-Meteo returned ${all.length} results for ${batch.length} locations`);
  return parseEach(all);
}
const Past = z.object({ hourly_units: z.object({ snowfall: z.literal('cm') }), hourly: z.object({ time: z.array(z.string()), snowfall: Series }) });
/** Over two weeks counts as more than one call per location. */
export const pastCost = (days: number) => Math.ceil((days + 1) / 14);
/** Past snowfall only, at most 92 days back. */
export async function fetchPast(points: Point[], days: number, spend: (n: number) => void) {
  const q = new URLSearchParams({
    latitude: points.map((p) => p.lat).join(), longitude: points.map((p) => p.lng).join(), elevation: points.map((p) => Math.round(p.elevationM)).join(),
    hourly: 'snowfall', past_days: String(Math.min(92, days)), forecast_days: '1', timezone: 'UTC', ...(KEY ? { apikey: KEY } : {}),
  });
  const json = await getJson(`${HOST}/v1/forecast?${q}`, { before: () => spend(points.length * pastCost(days)) }), all = z.array(Past).parse(Array.isArray(json) ? json : [json]);
  if (all.length !== points.length) throw new Error(`Open-Meteo returned ${all.length} results for ${points.length} locations`);
  return all.map(({ hourly }) => ({ hourly: { ...hourly, snow_depth: hourly.time.map(() => null) } }));
}
/** How long a batch must take to stay under the per-minute limit. */
export const paceMs = (points: number) => (points / LOCATIONS_PER_MIN) * 60_000;
