import type { Reading, ResortIndex, SnowSummary } from '@snowglobe/shared';
import type { SnowWindow } from './scale.ts';

export interface Area { country: string | null; region: string | null }
export const EVERYWHERE: Area = { country: null, region: null };
export interface Row { index: number; resort: ResortIndex; reading: Reading }

/** Most new snow first. Resorts with no reading are left out, never counted as 0; `read` says how many did have one. */
export function leaders(resorts: ResortIndex[], snow: Map<string, SnowSummary>, win: SnowWindow, area: Area = EVERYWHERE, limit = 20): { rows: Row[]; read: number } {
  const all = resorts.flatMap((resort, index) => {
    if ((area.country && resort.country !== area.country) || (area.region && resort.region !== area.region)) return [];
    const reading = snow.get(resort.key)?.[win];
    return reading && reading.value !== null ? [{ index, resort, reading, v: reading.value }] : [];
  });
  return { read: all.length, rows: all.filter((x) => x.v > 0).sort((a, b) => b.v - a.v || b.resort.lifts - a.resort.lifts).slice(0, limit).map(({ index, resort, reading }) => ({ index, resort, reading })) };
}
