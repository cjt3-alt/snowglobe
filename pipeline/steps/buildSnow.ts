import { pickBest, type Overnight, type Reading, type SnowSummary } from '@snowglobe/shared';
import type { modeledReadings } from '../sources/openmeteo.ts';
import type { stationReadings } from '../sources/snotel.ts';
import type { ReportedSnow } from '../sources/reported.ts';

/**
 * Decided 2026-12-23: modeled depth was off by a median of 55% at resorts with a sensor, so it is not published at all.
 * New snow and the forecast still are.
 */
const HIDDEN_DEPTH = 'No reliable depth here. The weather model is too far off to show';

/** The sensor wins only for the same night: a weather download from yesterday describes another one. The newer night wins otherwise. */
export function bestNight(modeled?: Overnight, station?: Overnight | null): Overnight | undefined {
  if (!station || station.value === null) return modeled;
  return modeled && modeled.from > station.from ? modeled : station;
}

export function mergeSnow(key: string, modeled: ReturnType<typeof modeledReadings>, station: ReturnType<typeof stationReadings>, reported?: ReportedSnow): SnowSummary {
  const best = (...r: (Reading | null | undefined)[]) => pickBest(r)!;
  return {
    key,
    new24: best(reported?.new24, station?.new24, modeled.new24),
    new48: best(reported?.new48, station?.new48, modeled.new48),
    new72: best(reported?.new72, station?.new72, modeled.new72),
    next72: modeled.next72,
    depth: best(reported?.baseDepth, station?.depth, { ...modeled.depth, value: null, note: HIDDEN_DEPTH }),
  };
}
