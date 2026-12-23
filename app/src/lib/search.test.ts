import { beforeAll, expect, it } from 'vitest';
import type { ResortIndex } from '@snowglobe/shared';
import { createSearch } from './search.ts';
import { runStyle } from './runs.ts';

const r = (name: string, lifts: number, country = 'US', region: string | null = null, alt?: string): ResortIndex => ({ key: name, slug: 'x', name, ...(alt ? { alt } : {}), center: [0, 0], country, region, locality: null, minM: 0, maxM: 100, lifts, tier: 1 });
const all = [
  r('Alta Badia', 59, 'IT', 'Bolzano'), r('Alta Ski Area', 11, 'US', 'Utah'), r('Loser-Altaussee', 10, 'AT'), r('Snowbird', 14, 'US', 'Utah'),
  r('Brévent/Flégère (Chamonix)', 18, 'FR', 'Haute-Savoie'), r('Petit Chamonix', 2, 'CA'), r('Niseko United', 29, 'JP', 'Hokkaido', 'ニセコユナイテッド, Niseko United'),
  r('St. Anton/St. Christoph/Stuben', 40, 'AT', 'Tyrol'), r('Großarl', 12, 'AT'), r('Vail', 32),
];
let find: (q: string) => string[];
beforeAll(() => { const s = createSearch(all); find = (q) => s(q).map((i) => all[i]!.name); });

it('puts the resort actually called Alta before bigger partial matches', () => expect(find('alta').slice(0, 2)).toEqual(['Alta Ski Area', 'Alta Badia']));
it('handles missing accents, dots and special letters', () => {
  expect(find('chamonix')[0]).toBe('Brévent/Flégère (Chamonix)');
  expect(find('st anton')[0]).toBe('St. Anton/St. Christoph/Stuben');
  expect(find('grossarl')[0]).toBe('Großarl');
});
it('tolerates typos', () => {
  expect(find('chamonx')[0]).toMatch(/Chamonix/);
  expect(find('snowbrid')[0]).toBe('Snowbird');
});
it('matches region, country and local script, biggest first', () => {
  expect(find('utah')).toEqual(['Snowbird', 'Alta Ski Area']);
  expect(find('austria')[0]).toBe('St. Anton/St. Christoph/Stuben');
  expect(find('ニセコ')[0]).toBe('Niseko United');
});
it('gives nothing for empty or unknown text', () => { expect(find('  ')).toEqual([]); expect(find('zzzzqq')).toEqual([]); });
it('uses local run colors, with shapes only in North America', () => {
  expect(runStyle('north_america', 'easy')).toMatchObject({ name: 'green', shape: 'circle' });
  expect(runStyle('europe', 'easy')).toMatchObject({ name: 'blue', shape: null });
  expect(runStyle('japan', 'intermediate').name).toBe('red');
});
