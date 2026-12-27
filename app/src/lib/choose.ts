import type { Reading, ResortDetail, ResortIndex, SnowSummary, Units } from '@snowglobe/shared';
import { localDate } from './format.ts';
import { regionOf, type Region } from './region.ts';
import { said } from './today.ts';

/** Two to five mountains side by side. */
export const MOST = 5;

export interface Trip {
  /** Forecast snow from now to the end of the last day. Null when a day of it is not known. */
  cm: number | null;
  /** The warmest hour and strongest gust from 8 am to 4 pm on the chosen days. Null when a day is not known. */
  highC: number | null; gustKmh: number | null;
}
/** What the forecast says for the days from `first` to `last`, as YYYY-MM-DD. */
export function tripOf(detail: ResortDetail, first: string, last: string, now: number): Trip {
  const today = localDate(detail.tz, new Date(now)), ahead = detail.forecast.days.filter((d) => d.date >= today && d.date <= last), chosen = ahead.filter((d) => d.date >= first);
  const reaches = ahead.at(-1)?.date === last;
  const all = (days: typeof ahead, pick: (d: (typeof ahead)[number]) => number | null | undefined) => { const v = days.map(pick); return reaches && v.length && v.every((x) => x != null) ? (v as number[]) : null; };
  const most = (v: number[] | null) => (v ? Math.max(...v) : null);
  return { cm: all(ahead, (d) => d.cm)?.reduce((a, b) => a + b, 0) ?? null, highC: most(all(chosen, (d) => d.highC)), gustKmh: most(all(chosen, (d) => d.gustKmh)) };
}

export type By = 'ahead' | 'new' | 'wind' | 'cold' | 'season';
export interface Side { resort: ResortIndex; detail: ResortDetail | null | undefined; summary: SnowSummary | null; trip: Trip | null }
export const valueOf = (s: Side, by: By): number | null =>
  by === 'ahead' ? (s.trip?.cm ?? null) : by === 'wind' ? (s.trip?.gustKmh ?? null) : by === 'cold' ? (s.trip?.highC ?? null) : by === 'new' ? (s.summary?.new72.value ?? null) : (s.summary?.season?.value ?? null);
/** Best first: most snow, least wind, coldest. A mountain without a reading goes last, never counted as 0. */
export function ranked(sides: Side[], by: By): Side[] {
  const sign = by === 'wind' || by === 'cold' ? 1 : -1;
  return sides.map((s) => ({ s, v: valueOf(s, by) })).sort((a, b) => (a.v === null ? 1 : 0) - (b.v === null ? 1 : 0) || sign * ((a.v ?? 0) - (b.v ?? 0))).map((x) => x.s);
}

const EARTH_KM = 6371, rad = Math.PI / 180;
/** Straight line, not by road. */
export function kmBetween([lng1, lat1]: [number, number], [lng2, lat2]: [number, number]): number {
  const a = Math.sin(((lat2 - lat1) * rad) / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(((lng2 - lng1) * rad) / 2) ** 2;
  return 2 * EARTH_KM * Math.asin(Math.sqrt(a));
}

export type Measure = 'new72' | 'next72' | 'season' | 'depth';
export type Area = 'all' | Region | { near: ResortIndex; km: number };
export interface Rank { resort: ResortIndex; reading: Reading }
/** Mountains with the most snow, largest first. One with no reading is left out, and so is 0: it is not "the most". */
export function mostSnow(resorts: ResortIndex[], snow: Map<string, SnowSummary>, o: { measure: Measure; area: Area; minLifts: number }): Rank[] {
  const inside = (r: ResortIndex) => (o.area === 'all' ? true : typeof o.area === 'string' ? regionOf(r) === o.area : kmBetween(r.center, o.area.near.center) <= o.area.km);
  return resorts.filter((r) => r.lifts >= o.minLifts && inside(r)).flatMap((resort) => {
    const reading = snow.get(resort.key)?.[o.measure];
    return reading?.value ? [{ resort, reading }] : [];
  }).sort((a, b) => b.reading.value! - a.reading.value!);
}

/** "about 13 inches" for a model, "13 inches" for a sensor. */
export const roughly = (cm: number, kind: Reading['kind'], units: Units) => { const t = said(cm, units); return kind === 'modeled' && !t.startsWith('under') ? `about ${t}` : t; };
/** "Saturday", or "today" and "tomorrow" where that is what people say. */
export function dayWord(date: string, today: string): string {
  const tomorrow = new Date(Date.parse(`${today}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
  return date === today ? 'today' : date === tomorrow ? 'tomorrow' : new Intl.DateTimeFormat('en-US', { weekday: 'long', timeZone: 'UTC' }).format(new Date(`${date}T12:00:00Z`));
}
