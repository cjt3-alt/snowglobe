import type { Reading, ResortIndex, SnowSummary } from '@snowglobe/shared';
import { expect, it } from 'vitest';
import { leaders } from './leaderboard.ts';

const resort = (key: string, country: string, region: string, lifts = 5) => ({ key, slug: key, name: key, center: [0, 0], country, region, locality: null, minM: 0, maxM: 500, lifts, tier: 2 }) as ResortIndex;
const r = (value: number | null): Reading => ({ value, kind: 'modeled', sourceName: 'Open-Meteo', observedAt: '2026-12-23T05:00:00Z' });
const snow = (key: string, new24: number | null, new72: number | null): [string, SnowSummary] => [key, { key, new24: r(new24), new48: r(null), new72: r(new72), next72: r(null), depth: r(null) }];
const resorts = [resort('a', 'US', 'Utah'), resort('b', 'US', 'Colorado'), resort('c', 'JP', 'Hokkaido'), resort('d', 'US', 'Utah'), resort('e', 'US', 'Utah', 9)];
const readings = new Map([snow('a', 0, 10), snow('b', 5, 30), snow('c', 1, 20), snow('d', null, null), snow('e', 0, 10)]);
const keys = (x: ReturnType<typeof leaders>) => x.rows.map((y) => y.resort.key).join('');

it('ranks the chosen window, bigger resort first on a tie', () => {
  expect(keys(leaders(resorts, readings, 'new72'))).toBe('bcea');
  expect(keys(leaders(resorts, readings, 'new24'))).toBe('bc');
  expect(keys(leaders(resorts, readings, 'new72', undefined, 2))).toBe('bc');
});
it('filters by country and region', () => {
  expect(keys(leaders(resorts, readings, 'new72', { country: 'US', region: null }))).toBe('bea');
  expect(keys(leaders(resorts, readings, 'new72', { country: 'US', region: 'Utah' }))).toBe('ea');
});
it('tells "no snow" from "no reading"', () => {
  expect(leaders(resorts, readings, 'new24', { country: 'US', region: 'Utah' })).toEqual({ rows: [], read: 2 });
  expect(leaders(resorts, readings, 'new48')).toEqual({ rows: [], read: 0 });
});
