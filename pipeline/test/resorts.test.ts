import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import type { SkiAreaFeature } from '../sources/openskidata.ts';
import { buildResorts, centerOf, displayName, slugify, type SlugRegistry } from '../steps/buildResorts.ts';
import { publishSnow } from '../steps/publish.ts';

const area = (o: { id?: string; name?: string; sources?: SkiAreaFeature['properties']['sources']; lifts?: number; max?: number; locality?: string } = {}): SkiAreaFeature => ({
  type: 'Feature', geometry: { type: 'Point', coordinates: [-111, 40, 2500] },
  properties: {
    id: o.id ?? 'hash', name: o.name ?? 'Vail', status: 'operating', activities: ['downhill'], websites: [],
    places: [{ iso3166_1Alpha2: 'US', iso3166_2: 'US-CO', localized: { en: { country: 'United States', region: 'Colorado', locality: o.locality ?? null } } }],
    sources: o.sources ?? [{ type: 'openstreetmap', id: 'way/1' }],
    statistics: { minElevation: 2000, maxElevation: o.max ?? 3000, lifts: { byType: { chair_lift: { count: o.lifts ?? 5 } } } },
  },
});
const none = { exclude: [], rename: {} };
const build = (f: SkiAreaFeature[], s: SlugRegistry = {}) => buildResorts(f, s, none);

it('keeps keys and slugs when id hashes, names and order change', () => {
  const a = build([area()]);
  const b = build([area({ id: 'new', name: 'Vail Resort' })], a.slugs);
  expect([b.resorts[0]!.key, b.resorts[0]!.slug]).toEqual(['way/1', 'vail-us-co']);
});
it('keeps the key when a Skimap-only resort gains an OSM id', () => {
  const sk = { type: 'skimap.org' as const, id: '9' };
  const a = build([area({ sources: [sk] })]);
  expect(build([area({ sources: [{ type: 'openstreetmap', id: 'way/7' }, sk] })], a.slugs).resorts[0]!.key).toBe('skimap/9');
});
it('resolves slug collisions with the locality', () => {
  const { resorts } = build([area({ lifts: 9 }), area({ sources: [{ type: 'openstreetmap', id: 'way/2' }], locality: 'Minturn' })]);
  expect(resorts.map((r) => r.slug)).toEqual(['vail-us-co', 'vail-minturn-us-co']);
});
it('requires a lift and 50 m of vertical', () => {
  expect(build([area({ lifts: 0 })]).resorts).toHaveLength(0);
  expect(build([area({ max: 2049 })]).resorts).toHaveLength(0);
});
it('folds names to ASCII and prefers the Latin name', () => {
  expect(slugify('Dolní Morava / Großarl Øst')).toBe('dolni-morava-grossarl-ost');
  expect(displayName('祇園山スキー場, Gionyama Ski Area')).toBe('Gionyama Ski Area');
  expect(displayName('Alta, Utah')).toBe('Alta, Utah');
});
it('finds a center for every geometry type', () => {
  const sq = [[0, 0], [2, 0], [2, 4], [0, 4], [0, 0]];
  expect(centerOf({ type: 'Point', coordinates: [1, 2, 3] })).toEqual([1, 2]);
  expect(centerOf({ type: 'Polygon', coordinates: [sq] })).toEqual([1, 2]);
  expect(centerOf({ type: 'MultiPolygon', coordinates: [[sq], [[[4, 0], [6, 4]]]] })).toEqual([3, 2]);
});
it('keeps the previous snow file when coverage is under 90%', () => {
  const p = join(mkdtempSync(join(tmpdir(), 'snow-')), 'snow.json');
  expect(publishSnow(p, { v: 1 }, 95, 100)).toBe(true);
  expect(publishSnow(p, { v: 2 }, 89, 100)).toBe(false);
  expect(JSON.parse(readFileSync(p, 'utf8'))).toEqual({ v: 1 });
});
