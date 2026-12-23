import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { lastCompletedHour, modeledReadings, parseOpenMeteo, sumWindow } from '../sources/openmeteo.ts';

const fixture = JSON.parse(readFileSync(new URL('../fixtures/openmeteo-alta-multi.json', import.meta.url), 'utf8'));
const hours = (from: string, n: number) => Array.from({ length: n }, (_, i) => new Date(Date.parse(from) + i * 3_600_000).toISOString().slice(0, 16));

it('accepts both the array and the single-object response', () => {
  expect(parseOpenMeteo(fixture)).toHaveLength(2);
  expect(parseOpenMeteo(fixture[0])).toHaveLength(1);
});
it('reads the saved Alta response', () => {
  const r = modeledReadings(parseOpenMeteo(fixture)[0]!, new Date('2026-12-23T04:44:00Z'));
  expect(r.new72.value).toBeCloseTo(13.37);
  expect(r.new24.value).toBeCloseTo(7.7);
  expect(r.depth.value).toBeCloseTo(116); // meters became cm
  expect(r.depth.observedAt).toBe('2026-12-23T04:00:00.000Z');
});
describe('72 h window', () => {
  const time = hours('2026-12-20T00:00:00Z', 100);
  const end = new Date('2026-12-23T04:00:00Z'); // index 76
  it('covers exactly 72 values, ending on the last completed hour', () => {
    const v = time.map((_, i) => (i === 76 || i === 5 ? 1 : i === 77 || i === 4 ? 100 : 0));
    expect(sumWindow(time, v, end, 72)).toEqual({ value: 2, missing: 0 });
  });
  it('floors to the hour', () => {
    expect(lastCompletedHour(new Date('2026-12-23T04:59:59Z')).toISOString()).toBe('2026-12-23T04:00:00.000Z');
    expect(lastCompletedHour(new Date('2026-12-23T05:00:00Z')).toISOString()).toBe('2026-12-23T05:00:00.000Z');
  });
  it('counts gaps, and gives null past 10%', () => {
    const gap = (n: number) => time.map((_, i) => (i > 76 - n && i <= 76 ? null : 1));
    expect(sumWindow(time, gap(7), end, 72)).toEqual({ value: 65, missing: 7 });
    expect(sumWindow(time, gap(8), end, 72)).toEqual({ value: null, missing: 8 });
  });
  it('treats hours outside the data as missing, not zero', () => {
    expect(sumWindow(time, time.map(() => 0), new Date('2027-01-05T00:00:00Z'), 72).value).toBeNull();
  });
  it('is unaffected by a daylight saving change (US, 2026-11-01)', () => {
    const t = hours('2026-10-30T00:00:00Z', 96);
    expect(sumWindow(t, t.map(() => 1), new Date('2026-11-02T00:00:00Z'), 72)).toEqual({ value: 72, missing: 0 });
  });
});
