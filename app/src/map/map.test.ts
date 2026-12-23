import { expect, it } from 'vitest';
import type { ResortIndex, SnowSummary } from '@snowglobe/shared';
import { globeRadius, zoomForRadius } from './camera.ts';
import { toGeoJSON } from './dots.ts';

const resort: ResortIndex = { key: 'a', slug: 'a', name: 'A', center: [0, 0], country: 'US', region: null, locality: null, minM: 0, maxM: 100, lifts: 3, tier: 2 };
const r = (value: number | null) => ({ value, kind: 'modeled' as const, sourceName: 'x', observedAt: '2026-12-22T00:00:00Z' });

it('leaves a missing reading out of the dot, and keeps a real zero', () => {
  const snow = new Map<string, SnowSummary>([['a', { key: 'a', new24: r(null), new48: r(0), new72: r(7), next72: r(1), depth: r(1) }]]);
  const p = toGeoJSON([resort], snow).features[0]!.properties!;
  expect('new24' in p).toBe(false);
  expect(p.new48).toBe(0);
  expect('new72' in toGeoJSON([resort], null).features[0]!.properties!).toBe(false);
});
it('finds the zoom that gives a wanted globe size', () => {
  expect(globeRadius(zoomForRadius(300, 38, 800), 38, 800)).toBeCloseTo(300, 0);
});
