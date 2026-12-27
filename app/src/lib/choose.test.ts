import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { ResortDetail, type Reading, type ResortIndex, type SnowSummary } from '@snowglobe/shared';
import { dayWord, kmBetween, mostSnow, ranked, roughly, tripOf, type Side } from './choose.ts';

const alta = ResortDetail.parse(JSON.parse(readFileSync(new URL('../../e2e/alta-morning.json', import.meta.url), 'utf8'))), now = Date.parse('2026-12-22T14:20:00Z');
const day = (date: string, cm: number | null, highC?: number | null, gustKmh?: number | null) => ({ date, cm, ...(highC === undefined ? {} : { highC }), ...(gustKmh === undefined ? {} : { gustKmh }) });
const at = (days: ReturnType<typeof day>[]): ResortDetail => ({ ...alta, forecast: { ...alta.forecast, days } });
const r = (value: number | null, kind: Reading['kind'] = 'station'): Reading => ({ value, kind, sourceName: 'x', observedAt: '2026-12-22T14:00:00Z' });
const resort = (key: string, center: [number, number], lifts = 9): ResortIndex => ({ key, slug: `${key}-us-ut`, name: key, center, country: 'US', region: 'Utah', locality: null, minM: 1, maxM: 2, lifts, tier: 1 });
const sum = (key: string, cm: number | null, kind?: Reading['kind']): SnowSummary => ({ key, new24: r(cm, kind), new48: r(cm, kind), new72: r(cm, kind), next72: r(0, 'modeled'), depth: r(null) });

it('adds the snow until the last day, and takes wind and warmth only from the days you ski', () => {
  const d = at([day('2026-12-21', 50, 9, 99), day('2026-12-22', 5, -1, 80), day('2026-12-23', 10, -9, 30), day('2026-12-24', 2, -4, 45), day('2026-12-25', 7, 3, 90)]);
  expect(tripOf(d, '2026-12-23', '2026-12-24', now)).toEqual({ cm: 17, highC: -4, gustKmh: 45 });
});
it('says nothing about days it does not know', () => {
  const d = at([day('2026-12-22', 5), day('2026-12-23', null, -9, null), day('2026-12-24', 2, -4, 45)]);
  expect(tripOf(d, '2026-12-22', '2026-12-22', now)).toEqual({ cm: 5, highC: null, gustKmh: null }); // a file from before Choose
  expect(tripOf(d, '2026-12-23', '2026-12-24', now)).toEqual({ cm: null, highC: -4, gustKmh: null });
  expect(tripOf(d, '2026-12-24', '2026-12-25', now)).toEqual({ cm: null, highC: null, gustKmh: null }); // past the forecast
});
it('puts the most snow, the least wind and the cold first, and a missing reading last', () => {
  const side = (key: string, trip: Side['trip'], cm: number | null): Side => ({ resort: resort(key, [0, 0]), detail: null, summary: sum(key, cm), trip });
  const all = [side('a', { cm: 0, highC: 2, gustKmh: 20 }, null), side('b', null, 0), side('c', { cm: 9, highC: -5, gustKmh: 60 }, 4)], keys = (by: Parameters<typeof ranked>[1]) => ranked(all, by).map((s) => s.resort.key).join('');
  expect([keys('ahead'), keys('wind'), keys('cold'), keys('new')]).toEqual(['cab', 'acb', 'cab', 'cba']);
});
it('lists the most snow, near a mountain too, without 0, missing readings or small hills', () => {
  const home = resort('home', [-111.64, 40.59]), near = resort('near', [-111.51, 40.65]), far = resort('far', [-106.36, 39.61]), hill = resort('hill', [-111.6, 40.6], 1), dry = resort('dry', [-111.6, 40.6]), none = resort('none', [-111.6, 40.6]);
  const resorts = [home, near, far, hill, dry, none], snow = new Map([sum('home', 5), sum('near', 8), sum('far', 20, 'modeled'), sum('hill', 90), sum('dry', 0), sum('none', null)].map((s) => [s.key, s]));
  const keys = (area: Parameters<typeof mostSnow>[2]['area'], minLifts = 4) => mostSnow(resorts, snow, { measure: 'new72', area, minLifts }).map((x) => x.resort.key);
  expect(keys('all')).toEqual(['far', 'near', 'home']);
  expect(keys({ near: home, km: 160 })).toEqual(['near', 'home']);
  expect(keys('wasatch', 0)[0]).toBe('hill');
  expect(keys('east')).toEqual([]);
  expect(kmBetween(home.center, far.center)).toBeGreaterThan(440);
  expect(kmBetween(home.center, far.center)).toBeLessThan(470);
});
it('says about only for a model, and names days the way people do', () => {
  expect([roughly(33, 'modeled', 'imperial'), roughly(33, 'station', 'imperial'), roughly(0.5, 'modeled', 'imperial')]).toEqual(['about 13 inches', '13 inches', 'under an inch']);
  expect(['2026-12-22', '2026-12-23', '2026-12-26'].map((d) => dayWord(d, '2026-12-22'))).toEqual(['today', 'tomorrow', 'Saturday']);
});
