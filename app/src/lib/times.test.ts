import { expect, it } from 'vitest';
import type { Block } from '@snowglobe/shared';
import { clock, heaviest, nextBlocks, span, whenSentence } from './times.ts';

const H = 3_600_000, tz = 'America/Denver', t0 = Date.parse('2026-12-23T07:00:00Z'); // midnight in Denver, start of Wednesday
const blocks = (cm: (number | null)[], over: Partial<Block> = {}): Block[] => cm.map((v, i) => ({ from: new Date(t0 + i * 4 * H).toISOString(), hours: 4, cm: v, tempC: -10, windKmh: 16.1, gustKmh: 40, ...over }));
const day = (...cm: number[]) => blocks([...cm, ...Array<number>(12 - cm.length).fill(0)]);

it('drops blocks that are over and stops 48 hours from now', () => {
  const all = blocks(Array(20).fill(0));
  expect(nextBlocks(all, t0)).toHaveLength(12);
  const later = nextBlocks(all, t0 + 9 * H);
  expect([later[0]!.from, later.length]).toEqual([all[2]!.from, 13]);
  expect(nextBlocks(all, t0 + 100 * H)).toEqual([]);
});
it('finds the shortest stretch with most of the snow', () => {
  expect(heaviest([0, 1, 6, 1, 0])).toEqual({ from: 2, to: 2 });
  expect(heaviest([0, 3, 3, 0, 1])).toEqual({ from: 1, to: 2 });
  expect(heaviest([0, 0])).toBeNull();
});
it('says when most of it falls and what it is like then', () => {
  expect(whenSentence(day(0, 0, 0, 0, 0, 10, 1), tz, 'imperial', t0)).toBe('About 4 in of snow before midnight Thursday. Most of it today, 8 PM to midnight, around 14°F with 10 mph wind.');
  expect(whenSentence(day(0, 0, 0, 0, 0, 5, 5), tz, 'metric', t0)).toBe('About 10 cm of snow before midnight Thursday. Most of it today 8 PM to Thursday 4 AM, around −10°C with 16 km/h wind.');
  expect(whenSentence(day(10), tz, 'metric', t0 + H)).toBe('About 10 cm of snow before midnight Thursday, where this forecast ends. Most of it between now and 4 AM, around −10°C with 16 km/h wind.');
  expect(whenSentence(blocks(Array(12).fill(1)), tz, 'metric', t0)).toBe('About 12 cm of snow before midnight Thursday, spread over most of that time.');
});
it('says no snow only when every block is known to be 0', () => {
  expect(whenSentence(day(0), tz, 'imperial', t0)).toBe('No snow forecast before midnight Thursday.');
  expect(whenSentence(day(0.2), tz, 'imperial', t0)).toMatch(/^Under 1 in of snow before midnight Thursday/);
  expect(whenSentence(blocks([0, null, ...Array(10).fill(0)]), tz, 'imperial', t0)).toBe('Part of the snow forecast is missing, so there is no total.');
});
it('leaves out an unknown temperature or wind, and never claims 48 hours it does not have', () => {
  expect(whenSentence(blocks([10, 0, 0], { tempC: null }), tz, 'metric', t0)).toBe('About 10 cm of snow before noon today, where this forecast ends. Most of it between now and 4 AM, with 16 km/h wind.');
  expect(whenSentence(blocks([10, 0, 0], { tempC: null, windKmh: null }), tz, 'metric', t0)).toMatch(/4 AM\.$/);
});
it('writes local times, also where the clock is half an hour off', () => {
  expect([clock(t0, tz), clock(t0 + 12 * H, tz), clock(t0 + 8 * H, tz), clock(t0, 'Asia/Kolkata')]).toEqual(['midnight', 'noon', '8 AM', '12:30 PM']);
  expect(span(t0 + 44 * H, t0 + 48 * H, tz, t0)).toBe('Thursday, 8 PM to midnight');
});
