import { mToCm } from '@snowglobe/shared';
import type { OpenMeteoLocation } from '../sources/openmeteo.ts';
import { smoothedAt, sumIncreases, type StationSeries } from '../sources/snotel.ts';

const HOUR = 3_600_000;
/** One finished day at one resort, in its own local time. Null means not known, never zero. */
export interface Day { day: string; newCm: number | null; depthCm: number | null; sweCm: number | null }
export interface HistoryRow extends Day { key: string; kind: 'station' | 'modeled' }

const dateIn = (tz: string) => {
  const f = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' });
  return (ms: number) => f.format(ms);
};

/**
 * Finished local days inside one weather download. It reaches back three days, so a day or two of missed runs still fills in.
 * The first date is dropped because the download starts partway through it.
 */
export function modeledDays(loc: { hourly: Pick<OpenMeteoLocation['hourly'], 'time' | 'snowfall' | 'snow_depth'> }, tz: string, now: Date): Day[] {
  const date = dateIn(tz), today = date(now.getTime()), days = new Map<string, { sum: number; hours: number; missing: number; depth: number | null }>();
  loc.hourly.time.forEach((t, i) => {
    // A value covers the hour that ENDS at t, so midnight belongs to the day before.
    const day = date(Date.parse(`${t}:00Z`) - HOUR / 2);
    if (day >= today) return;
    const d = days.get(day) ?? { sum: 0, hours: 0, missing: 0, depth: null }, v = loc.hourly.snowfall[i] ?? null, m = loc.hourly.snow_depth[i] ?? null;
    d.hours++;
    if (v === null) d.missing++; else d.sum += v;
    d.depth = m === null ? null : +mToCm(m).toFixed(1);
    days.set(day, d);
  });
  return [...days].slice(1).map(([day, d]) => ({ day, newCm: d.missing > d.hours * 0.1 ? null : +d.sum.toFixed(2), depthCm: d.depth, sweCm: null }));
}

/** Finished local days from a sensor: depth and water at the day's end, and the rise since the day before. */
export function stationDays(series: StationSeries, tz: string, now: Date): Day[] {
  const date = dateIn(tz), last = Math.floor(now.getTime() / HOUR) * HOUR, ends: number[] = [];
  for (let t = last; t > last - 6 * 24 * HOUR; t -= HOUR) if (date(t - HOUR / 2) !== date(t + HOUR / 2)) ends.unshift(t);
  return ends.slice(1).flatMap((end, i) => {
    const depth = smoothedAt(series.depth, end), swe = smoothedAt(series.swe, end);
    if (depth === null && swe === null) return [];
    return [{ day: date(end - HOUR / 2), newCm: sumIncreases([smoothedAt(series.depth, ends[i]!), depth]), depthCm: depth === null ? null : +depth.toFixed(1), sweCm: swe === null ? null : +swe.toFixed(2) }];
  });
}
