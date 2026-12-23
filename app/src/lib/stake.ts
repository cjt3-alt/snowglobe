import { cmToIn, type Units } from '@snowglobe/shared';

export type StakeType = 'storm' | 'ground';
export interface StakeScale { max: number; step: number; marks: number[]; ticks: number[]; toUnit: (cm: number) => number }

/** [top of the stake, one painted block, one small tick], all in the user's unit. Metric has its own round marks. */
const SCALES: Record<StakeType, Record<Units, [number, number, number][]>> = {
  storm: {
    imperial: [[12, 2, 1], [24, 4, 1], [36, 6, 2], [60, 10, 5], [96, 12, 6], [144, 24, 12]],
    metric: [[30, 5, 1], [60, 10, 5], [100, 20, 5], [150, 25, 5], [240, 40, 20], [400, 50, 25]],
  },
  ground: {
    imperial: [[24, 4, 1], [36, 4, 2], [48, 6, 2], [72, 6, 2], [96, 12, 2], [120, 12, 4], [168, 12, 6], [240, 20, 10], [360, 30, 15]],
    metric: [[60, 10, 2], [100, 10, 5], [150, 25, 5], [200, 20, 10], [300, 25, 12.5], [400, 50, 10], [600, 50, 25], [900, 100, 50]],
  },
};

/** The smallest round scale that leaves a whole painted block above the snow, and on the ground a good third of the board. */
export function stakeScale(topCm: number, units: Units, type: StakeType): StakeScale {
  const toUnit = (cm: number) => (units === 'imperial' ? cmToIn(cm) : cm), top = toUnit(topCm), list = SCALES[type][units], room = type === 'ground' ? 0.68 : 1;
  const fits = (m: number, s: number) => top <= m - s && top <= m * room;
  let [max, step, tick] = list.find(([m, s]) => fits(m, s)) ?? list.at(-1)!;
  while (!fits(max, step)) { max *= 2; step *= 2; tick *= 2; }
  const every = (n: number) => Array.from({ length: Math.round(max / n) }, (_, i) => (i + 1) * n);
  return { max, step, marks: every(step), ticks: every(tick).filter((t) => t % step !== 0), toUnit };
}

/** Pushes side labels apart, keeping their order, inside [min, max]. y grows downward. */
export function spread(ys: number[], gap: number, min: number, max: number): number[] {
  const out = [...ys];
  for (let i = 0; i < out.length; i++) out[i] = Math.max(out[i]!, i ? out[i - 1]! + gap : min);
  for (let i = out.length - 1; i >= 0; i--) out[i] = Math.min(out[i]!, i < out.length - 1 ? out[i + 1]! - gap : max);
  return out;
}
