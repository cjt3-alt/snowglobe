import { cmToIn, type Units } from '@snowglobe/shared';

const TOPS = { imperial: [12, 24, 36, 60, 90, 120, 180, 240, 360], metric: [30, 60, 100, 150, 200, 300, 400, 600, 900] };
const STEP = { imperial: [2, 4, 6, 12, 15, 20, 30, 40, 60], metric: [5, 10, 20, 25, 50, 50, 100, 100, 150] };

/** A round scale that leaves some stake showing above the snow. Everything is in the user's unit. */
export function stakeScale(topCm: number, units: Units): { max: number; ticks: number[]; toUnit: (cm: number) => number } {
  const toUnit = (cm: number) => (units === 'imperial' ? cmToIn(cm) : cm), tops = TOPS[units];
  let i = tops.findIndex((t) => t >= toUnit(topCm) * 1.12);
  if (i < 0) i = tops.length - 1;
  const max = Math.max(tops[i]!, Math.ceil(toUnit(topCm))), step = STEP[units][i]!;
  return { max, ticks: Array.from({ length: Math.floor(max / step) + 1 }, (_, n) => n * step), toUnit };
}

/** Pushes side labels apart, keeping their order, inside [min, max]. y grows downward. */
export function spread(ys: number[], gap: number, min: number, max: number): number[] {
  const out = [...ys];
  for (let i = 0; i < out.length; i++) out[i] = Math.max(out[i]!, i ? out[i - 1]! + gap : min);
  for (let i = out.length - 1; i >= 0; i--) out[i] = Math.min(out[i]!, i < out.length - 1 ? out[i + 1]! - gap : max);
  return out;
}
