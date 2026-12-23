import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { parseOpenMeteo } from '../sources/openmeteo.ts';
import type { Sample } from '../sources/snotel.ts';
import { State } from '../state.ts';
import { modeledDays, stationDays, type HistoryRow } from '../steps/history.ts';

const H = 3_600_000, T0 = Date.parse('2026-12-20T00:00:00Z');
const base = parseOpenMeteo(JSON.parse(readFileSync(new URL('../fixtures/openmeteo-alta-multi.json', import.meta.url), 'utf8')))[0]!;
const time = Array.from({ length: 264 }, (_, i) => new Date(T0 + i * H).toISOString().slice(0, 16));
const flat = { ...base, hourly: { ...base.hourly, time, snowfall: time.map((): number | null => 1), snow_depth: time.map((_, i): number | null => i / 100) } };
const now = new Date('2026-12-23T18:07:00Z');

it('saves only finished local days, each with its own 24 hours', () => {
  expect(modeledDays(flat, 'America/Denver', now).map((d) => [d.day, d.newCm])).toEqual([['2026-12-20', 24], ['2026-12-21', 24], ['2026-12-22', 24]]);
  expect(modeledDays(flat, 'Asia/Tokyo', now).map((d) => [d.day, d.newCm])).toEqual([['2026-12-21', 24], ['2026-12-22', 24], ['2026-12-23', 24]]);
});
it('takes depth at the end of the day', () => {
  // Denver midnight is 07:00Z, 79 hours in.
  expect(modeledDays(flat, 'America/Denver', now).at(-1)!.depthCm).toBe(79);
});
it('handles the 23 and 25 hour days when clocks change', () => {
  const from = Date.parse('2026-03-06T00:00:00Z'), t = time.map((_, i) => new Date(from + i * H).toISOString().slice(0, 16));
  const spring = modeledDays({ ...flat, hourly: { ...flat.hourly, time: t } }, 'America/Denver', new Date('2026-03-10T12:00:00Z'));
  expect(spring.find((d) => d.day === '2026-03-08')!.newCm).toBe(23);
});
it('keeps a gap as unknown, never zero', () => {
  const gap = { ...flat, hourly: { ...flat.hourly, snowfall: flat.hourly.snowfall.map((v, i) => (i > 40 && i < 50 ? null : v)) } };
  expect(modeledDays(gap, 'America/Denver', now).map((d) => d.newCm)).toEqual([24, null, 24]);
});
it('reads a sensor day from midnight to midnight, and settling is not negative snow', () => {
  const mid = Date.parse('2026-12-22T07:00:00Z');
  const depth: Sample[] = Array.from({ length: 120 }, (_, i) => { const t = now.getTime() - 7 * 60_000 - (119 - i) * H; return { t, cm: t < mid ? 100 : Math.min(118, 100 + (t - mid) / H) }; });
  const days = stationDays({ depth, swe: [] }, 'America/Denver', now);
  expect(days.at(-1)).toMatchObject({ day: '2026-12-22', depthCm: 118, sweCm: null });
  expect(days.at(-1)!.newCm).toBeCloseTo(18, 5);
  expect(days.at(-2)).toMatchObject({ day: '2026-12-21', newCm: 0, depthCm: 100 });
  expect(stationDays({ depth: depth.map((d) => ({ ...d, cm: 200 - (d.t - now.getTime()) / H })), swe: [] }, 'America/Denver', now).slice(1).every((d) => d.newCm === 0)).toBe(true);
  expect(stationDays({ depth: [], swe: [] }, 'America/Denver', now)).toEqual([]);
});
it('fills in after missed days, updates a day once, and a later gap never erases it', () => {
  const s = new State(':memory:'), save = (days: Omit<HistoryRow, 'key' | 'kind'>[]) => s.saveHistory(days.map((d) => ({ key: 'k', kind: 'modeled', ...d })));
  save(modeledDays(flat, 'America/Denver', now));
  save([{ day: '2026-12-22', newCm: null, depthCm: 80, sweCm: null }]);
  save(modeledDays({ ...flat, hourly: { ...flat.hourly, time: time.map((_, i) => new Date(T0 + (i + 48) * H).toISOString().slice(0, 16)) } }, 'America/Denver', new Date(now.getTime() + 48 * H)));
  expect(s.history('k').map((d) => [d.day, d.newCm])).toEqual([['2026-12-20', 24], ['2026-12-21', 24], ['2026-12-22', 24], ['2026-12-23', 24], ['2026-12-24', 24]]);
  expect(s.historySpan()).toMatchObject({ resorts: 1, days: 5, first: '2026-12-20', last: '2026-12-24' });
});
it('keeps the first forecast of a day', () => {
  const s = new State(':memory:'), f = (cm: number) => s.logForecasts([{ key: 'k', days: [{ date: '2026-12-23', cm }, { date: '2026-12-24', cm: null }] }]);
  f(5); f(9);
  expect(s.db.prepare('SELECT cm FROM forecast_log').all().map((r) => r.cm)).toEqual(['[5,null]']);
});
