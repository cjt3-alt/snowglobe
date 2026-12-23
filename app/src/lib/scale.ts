import type { SnowField } from '@snowglobe/shared';

export type SnowWindow = Exclude<SnowField, 'depth'>;
export const WINDOWS: { id: SnowWindow; label: string; long: string }[] = [
  { id: 'new24', label: '24h', long: 'New snow, last 24 hours' },
  { id: 'new48', label: '48h', long: 'New snow, last 48 hours' },
  { id: 'new72', label: '72h', long: 'New snow, last 72 hours' },
  { id: 'next72', label: 'Next 3 days', long: 'Forecast snow, next 3 days' },
];

/** Steps, not a gradient, so a value can be read off the legend. `from` is in cm. */
export const STEPS = [
  { from: 0, color: '#8FA1AC', imperial: '0', metric: '0' },
  { from: 0.001, color: '#8DB9D6', imperial: 'Under 2', metric: 'Under 5' },
  { from: 5, color: '#4F93C4', imperial: '2 to 6', metric: '5 to 15' },
  { from: 15, color: '#1F66A8', imperial: '6 to 12', metric: '15 to 30' },
  { from: 30, color: '#143F86', imperial: '12 to 24', metric: '30 to 60' },
  { from: 60, color: '#0B1F57', imperial: 'Over 24', metric: 'Over 60' },
] as const;
export const NO_DATA = '#6F8592';
