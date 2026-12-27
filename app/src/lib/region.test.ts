import { existsSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { MAJORS } from '../marks/majors.ts';
import { nameOf, parkedAddress, regionOf } from './region.ts';

const r = (region: string | null, lon = -100, slug = 'x') => ({ slug, name: 'A;B', region, center: [lon, 45] as [number, number] });
it('finds the region of a resort, and splits British Columbia at the coast range', () => {
  expect([r('Vermont'), r('Utah'), r('British Columbia', -122.9), r('British Columbia', -117), r('Ohio'), r(null)].map(regionOf)).toEqual(['east', 'wasatch', 'coast', 'canada', 'midwest', 'midwest']);
  expect(nameOf(r('Ohio'))).toBe('A');
});
it('has both cuts of a mark for every major resort, under an address that exists', () => {
  const slugs = new Set(Object.values(JSON.parse(readFileSync(new URL('../../../pipeline/data/slugs.json', import.meta.url), 'utf8'))));
  for (const s of Object.keys(MAJORS)) {
    expect(slugs.has(s), s).toBe(true);
    for (const cut of ['fine', 'bold']) expect(existsSync(new URL(`../marks/${s}-${cut}.svg`, import.meta.url)), `${s}-${cut}`).toBe(true);
  }
});
it('knows a parked address from a wrong one', () => expect(['niseko-united-jp-01', 'grand-tourmalet-fr-65', 'vail-us-co', 'sun-peaks-resort-ca-bc', 'nonsense'].map(parkedAddress)).toEqual([true, true, false, false, false]));
