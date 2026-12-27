import { expect, it } from 'vitest';
import { landing } from './flight.ts';

const r = { key: 'a', slug: 'a', name: 'A', center: [-111.62, 40.58] as [number, number], country: 'US', region: null, locality: null, minM: 0, maxM: 1, lifts: 1, tier: 1 as const };
const geo = (bounds: [number, number, number, number]) => ({ key: 'a', convention: 'europe' as const, bounds, bearing: 162, km: {}, website: null, runs: [], lifts: [] });
it('zooms out for bigger resorts and for less room', () => {
  const small = landing(r, geo([-111.65, 40.56, -111.6, 40.59]), 880, 800), big = landing(r, geo([-112, 40.4, -111.4, 40.8]), 880, 800);
  expect(big.zoom).toBeLessThan(small.zoom);
  expect(landing(r, geo([-111.65, 40.56, -111.6, 40.59]), 375, 340).zoom).toBeLessThan(small.zoom);
  expect(small).toMatchObject({ pitch: 60, bearing: 162 });
});
it('still lands without map data', () => expect(landing(r, null, 800, 800)).toMatchObject({ center: r.center, zoom: 13 }));
