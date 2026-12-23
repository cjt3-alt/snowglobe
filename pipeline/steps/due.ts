import type { ResortIndex } from '@snowglobe/shared';

const HOUR = 3_600_000;
/** A little under 12 and 24 hours, so an hourly check lands on the same hour every time. */
export const WEATHER_EVERY = { 1: 11.5 * HOUR, 2: 11.5 * HOUR, 3: 23.5 * HOUR } as const;
export const STATIONS_EVERY = 2.5 * HOUR;
export const RESORTS_EVERY = 7 * 24 * HOUR - HOUR / 2;
/** Older than this counts as not covered. */
export const COVERED = 36 * HOUR;

/** Resorts whose weather is due, most overdue first, bigger resorts first among equals. */
export function dueWeather(resorts: ResortIndex[], times: Map<string, number>, now: number): ResortIndex[] {
  const late = (r: ResortIndex) => { const at = times.get(r.key); return at === undefined ? Infinity : (now - at) / WEATHER_EVERY[r.tier]; };
  return resorts.map((r) => ({ r, late: late(r) })).filter((x) => x.late >= 1)
    .sort((a, b) => (a.late === b.late ? a.r.tier - b.r.tier : b.late - a.late)).map((x) => x.r);
}
/** Tier 1 needs a mid-mountain and a summit point. */
export const cost = (r: ResortIndex) => (r.tier === 1 ? 2 : 1);

/** Groups resorts into requests of at most `max` points, never splitting a resort. */
export function batches(resorts: ResortIndex[], max: number): ResortIndex[][] {
  const out: ResortIndex[][] = [];
  let points = Infinity;
  for (const r of resorts) {
    if (points + cost(r) > max) { out.push([]); points = 0; }
    out.at(-1)!.push(r);
    points += cost(r);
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
