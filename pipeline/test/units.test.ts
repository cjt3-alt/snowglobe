import { expect, it } from 'vitest';
import { formatDepth, formatElevation, formatSnowfall, ftToM, inToCm, mToCm, pickBest, type Reading } from '@snowglobe/shared';

it('converts at the boundaries', () => {
  expect(mToCm(1.16)).toBeCloseTo(116);
  expect(inToCm(10)).toBeCloseTo(25.4);
  expect(ftToM(8750)).toBeCloseTo(2667);
  expect(formatElevation(2667, 'imperial')).toBe('8,750 ft');
  expect(formatElevation(2667, 'metric')).toBe('2,667 m');
});
it('never renders null as zero, or a trace as zero', () => {
  for (const u of ['imperial', 'metric'] as const) {
    expect(formatSnowfall(null, u)).toBe('No reading');
    expect(formatDepth(null, u, true)).toBe('No reading');
  }
  expect(formatSnowfall(0, 'imperial')).toBe('0 in');
  expect(formatSnowfall(0.3, 'imperial')).toBe('under 1 in');
});
it('rounds modeled depth only', () => {
  expect(formatDepth(116, 'imperial', true)).toBe('~45 in');
  expect(formatDepth(116, 'metric', true)).toBe('~120 cm');
  expect(formatDepth(116, 'imperial', false)).toBe('46 in');
});
it('prefers reported, then station, then modeled, skipping empty ones', () => {
  const r = (kind: Reading['kind'], value: number | null): Reading => ({ kind, value, sourceName: kind, observedAt: '2026-12-22T00:00:00Z' });
  expect(pickBest([r('modeled', 1), r('station', 2), r('reported', 3)])?.kind).toBe('reported');
  expect(pickBest([r('modeled', 1), r('station', 2)])?.kind).toBe('station');
  expect(pickBest([r('modeled', 1), r('station', null)])?.kind).toBe('modeled');
  expect(pickBest([r('modeled', null)])?.value).toBeNull();
});
