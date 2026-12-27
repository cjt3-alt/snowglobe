import { z } from 'zod';
import { ftToM, inToCm, type Overnight, type Reading } from '@snowglobe/shared';
import { getJson } from '../http.ts';

const BASE = 'https://wcc.sc.egov.usda.gov/awdbRestApi/services/v1';
const HOUR = 3_600_000;

const StationRow = z.object({
  stationTriplet: z.string(), stationId: z.string(), name: z.string(),
  elevation: z.number(), latitude: z.number(), longitude: z.number(), dataTimeZone: z.number(),
});
export interface Station { triplet: string; id: string; name: string; elevationM: number; lat: number; lng: number; utcOffset: number }
export const parseStations = (json: unknown): Station[] => z.array(StationRow).parse(json).map((s) => ({
  triplet: s.stationTriplet, id: s.stationId, name: s.name, elevationM: ftToM(s.elevation), lat: s.latitude, lng: s.longitude, utcOffset: s.dataTimeZone,
}));

const DataRow = z.object({
  stationTriplet: z.string(),
  data: z.array(z.object({
    stationElement: z.object({ elementCode: z.string(), storedUnitCode: z.literal('in') }),
    values: z.array(z.object({ date: z.string(), value: z.number().nullish() })),
  })),
});
export interface Sample { t: number; cm: number }
export interface StationSeries { depth: Sample[]; swe: Sample[] }

/** Timestamps use the station's fixed offset, not UTC. Inches become cm here. */
export function parseHourly(json: unknown, stations: Station[]): Map<string, StationSeries> {
  const offset = new Map(stations.map((s) => [s.triplet, s.utcOffset]));
  const out = new Map<string, StationSeries>();
  for (const row of z.array(DataRow).parse(json)) {
    const off = offset.get(row.stationTriplet);
    if (off === undefined) continue;
    const get = (code: string): Sample[] =>
      (row.data.find((d) => d.stationElement.elementCode === code)?.values ?? [])
        .filter((v): v is { date: string; value: number } => typeof v.value === 'number' && v.value >= 0)
        .map((v) => ({ t: Date.parse(`${v.date.replace(' ', 'T')}:00Z`) - off * HOUR, cm: inToCm(v.value) }));
    out.set(row.stationTriplet, { depth: dropSpikes(get('SNWD')), swe: get('WTEQ') });
  }
  return out;
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b), m = s.length >> 1;
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};

/** Reject jumps over 60 cm in an hour, starting from a value near the series median. */
export function dropSpikes(s: Sample[]): Sample[] {
  if (!s.length) return s;
  const mid = median(s.map((v) => v.cm));
  const out: Sample[] = [];
  for (const v of s) {
    const prev = out.at(-1);
    const ok = prev ? Math.abs(v.cm - prev.cm) <= 60 * Math.max(1, (v.t - prev.t) / HOUR) : Math.abs(v.cm - mid) <= 60;
    if (ok) out.push(v);
  }
  return out;
}

/** Median of the 3 hourly values ending at t. Also removes the false midnight jumps in raw WTEQ. */
export function smoothedAt(s: Sample[], t: number): number | null {
  const xs = s.filter((v) => v.t <= t && v.t > t - 3 * HOUR).map((v) => v.cm);
  return xs.length ? median(xs) : null;
}

/** Sum of positive day-to-day increases. Never last minus first: snow settles. */
export function sumIncreases(depths: (number | null)[]): number | null {
  if (depths.length < 2 || depths.some((d) => d === null)) return null;
  let sum = 0;
  for (let i = 1; i < depths.length; i++) sum += Math.max(0, depths[i]! - depths[i - 1]!);
  return +sum.toFixed(2);
}

const MAX_AGE_H = 6;
export function stationReadings(st: Station, series: StationSeries, now: Date) {
  const latest = series.depth.filter((s) => s.t <= now.getTime()).at(-1);
  if (!latest || now.getTime() - latest.t > MAX_AGE_H * HOUR) return null;
  const base = { kind: 'station' as const, sourceName: `SNOTEL ${st.id} ${st.name}`, observedAt: new Date(latest.t).toISOString(), elevationM: Math.round(st.elevationM) };
  // Rolling 24 h steps back from the latest reading, so the windows line up with "last 24/48/72 h".
  const at = (s: Sample[], days: number) => smoothedAt(s, latest.t - days * 24 * HOUR);
  const fresh = (days: number): Reading => {
    const steps = Array.from({ length: days + 1 }, (_, i) => days - i);
    const value = sumIncreases(steps.map((d) => at(series.depth, d)));
    const water = sumIncreases(steps.map((d) => at(series.swe, d)));
    const hidden = value === 0 && water !== null && water >= inToCm(0.2);
    const note = 'Station estimate; settling makes it run low' + (hidden ? '. Snow water rose while depth did not, so some snow probably fell' : '');
    return { ...base, value, note };
  };
  return { depth: { ...base, value: at(series.depth, 0) } satisfies Reading, new24: fresh(1), new48: fresh(2), new72: fresh(3) };
}

/** Last night's rise in depth at the sensor, between the same two times as the modeled figure. Never below zero: snow settles. */
export function stationOvernight(st: Station, series: StationSeries, window: { from: number; to: number }, now: Date): Overnight | null {
  const latest = series.depth.filter((s) => s.t <= now.getTime()).at(-1);
  if (!latest) return null;
  const to = Math.min(window.to, latest.t);
  // Under three hours, both ends would be smoothed from the same readings.
  if (to - window.from < 3 * HOUR) return null;
  const value = sumIncreases([smoothedAt(series.depth, window.from), smoothedAt(series.depth, to)]), iso = new Date(to).toISOString();
  return { value, kind: 'station', sourceName: `SNOTEL ${st.id} ${st.name}`, observedAt: iso, elevationM: Math.round(st.elevationM), note: 'Station estimate; settling makes it run low', from: new Date(window.from).toISOString(), to: iso };
}

/** Finished days from DAILY values. The value for a date is the reading at the end of that date. */
export function parseDaily(json: unknown, from: string): Map<string, { day: string; newCm: number | null; depthCm: number | null; sweCm: number | null }[]> {
  return new Map(z.array(DataRow).parse(json).map((row) => {
    const get = (code: string) => new Map((row.data.find((d) => d.stationElement.elementCode === code)?.values ?? []).flatMap((v) => (typeof v.value === 'number' && v.value >= 0 ? [[v.date.slice(0, 10), inToCm(v.value)] as const] : [])));
    const depth = get('SNWD'), swe = get('WTEQ'), days = [...new Set([...depth.keys(), ...swe.keys()])].filter((d) => d >= from).sort();
    return [row.stationTriplet, days.map((day) => {
      const before = new Date(Date.parse(day) - 24 * HOUR).toISOString().slice(0, 10), d = depth.get(day) ?? null, w = swe.get(day);
      return { day, newCm: sumIncreases([depth.get(before) ?? null, d]), depthCm: d === null ? null : +d.toFixed(1), sweCm: w === undefined ? null : +w.toFixed(2) };
    })];
  }));
}
/** `today` is left out: it has no end yet. */
export async function fetchDaily(stations: Station[], from: string, today: string) {
  const back = (d: string) => new Date(Date.parse(d) - 24 * HOUR).toISOString().slice(0, 10), out: ReturnType<typeof parseDaily> = new Map();
  for (let i = 0; i < stations.length; i += 50) {
    const json = await getJson(`${BASE}/data?stationTriplets=${stations.slice(i, i + 50).map((s) => s.triplet).join()}&elements=SNWD,WTEQ&duration=DAILY&beginDate=${back(from)}&endDate=${back(today)}`);
    for (const [k, v] of parseDaily(json, from)) out.set(k, v);
  }
  return out;
}

export const fetchStations = async () => parseStations(await getJson(`${BASE}/stations?stationTriplets=*:*:SNTL&elements=SNWD&activeOnly=true`));

export async function fetchHourly(stations: Station[], now: Date): Promise<Map<string, StationSeries>> {
  const day = (d: number) => new Date(now.getTime() + d * 24 * HOUR).toISOString().slice(0, 10);
  const out = new Map<string, StationSeries>();
  for (let i = 0; i < stations.length; i += 50) {
    const b = stations.slice(i, i + 50);
    const json = await getJson(`${BASE}/data?stationTriplets=${b.map((s) => s.triplet).join()}&elements=SNWD,WTEQ&duration=HOURLY&beginDate=${day(-5)}&endDate=${day(1)}`);
    for (const [k, v] of parseHourly(json, b)) out.set(k, v);
  }
  return out;
}
