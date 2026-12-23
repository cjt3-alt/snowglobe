import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { formatTemp, formatWind, hideModeledDepth, snowBands, type Reading, type SnowSummary } from '@snowglobe/shared';
import { conditionsAt, forecastDays, modeledReadings, parseOpenMeteo } from '../sources/openmeteo.ts';
import { mergeSnow } from '../steps/buildSnow.ts';

const loc = parseOpenMeteo(JSON.parse(readFileSync(new URL('../fixtures/openmeteo-alta-multi.json', import.meta.url), 'utf8')))[0]!;
const now = new Date('2026-12-23T04:44:00Z');
const r = (value: number | null, kind: Reading['kind'] = 'station'): Reading => ({ value, kind, sourceName: 'x', observedAt: '2026-12-23T04:00:00Z' });
const sum = (a: Reading, b: Reading, c: Reading, d = r(100)): SnowSummary => ({ key: 'k', new24: a, new48: b, new72: c, next72: r(0, 'modeled'), depth: d });

it('cuts the forecast into local days, and midnight belongs to the day before', () => {
  const t0 = Date.parse('2026-12-23T00:00:00Z'), time = Array.from({ length: 72 }, (_, i) => new Date(t0 + i * 3_600_000).toISOString().slice(0, 16));
  const flat = { ...loc, hourly: { ...loc.hourly, time, snowfall: time.map(() => 1) } };
  // 04:00Z is 21:00 in Denver: three hours of the 22nd are left, then full days.
  expect(forecastDays(flat, 'America/Denver', now, 3)).toEqual([{ date: '2026-12-22', cm: 3 }, { date: '2026-12-23', cm: 24 }, { date: '2026-12-24', cm: 24 }]);
  expect(forecastDays(flat, 'Asia/Tokyo', now, 1)).toEqual([{ date: '2026-12-23', cm: 11 }]);
});
it('gives null for a forecast day with too many gaps', () => {
  const gaps = { ...loc, hourly: { ...loc.hourly, snowfall: loc.hourly.snowfall.map(() => null) } };
  expect(forecastDays(gaps, 'America/Denver', now).every((d) => d.cm === null)).toBe(true);
});
it('reads conditions at the last full hour', () => {
  const c = conditionsAt(loc, 2909.4, now);
  expect(c).toMatchObject({ elevationM: 2909, tempC: -19.5, observedAt: '2026-12-23T04:00:00.000Z' });
  expect(conditionsAt(loc, 2909, new Date('2030-01-01T00:00:00Z')).tempC).toBeNull();
});
it('never publishes or shows a modeled depth, but keeps a sensor depth', () => {
  const m = modeledReadings(loc, now);
  expect(m.depth.value).toBeGreaterThan(0);
  expect(mergeSnow('k', m, null).depth.value).toBeNull();
  expect(hideModeledDepth(sum(r(1), r(1), r(1), r(90, 'modeled'))).depth.value).toBeNull();
  expect(hideModeledDepth(sum(r(1), r(1), r(1), r(90))).depth.value).toBe(90);
});
it('splits the 72 h total into layers, only when one kind of source gave all three', () => {
  expect(snowBands(sum(r(20), r(40), r(45)))).toEqual({ last24: 20, to48: 20, to72: 5 });
  expect(snowBands(sum(r(20), r(40), r(45, 'modeled')))).toBeNull();
  expect(snowBands(sum(r(null), r(40), r(45)))).toBeNull();
});
it('formats temperature and wind, and a missing value is never zero', () => {
  expect(formatTemp(-19.5, 'imperial')).toBe('−3°F');
  expect(formatTemp(-0.2, 'metric')).toBe('0°C');
  expect(formatWind(36, 'imperial')).toBe('22 mph');
  expect([formatTemp(null, 'metric'), formatWind(null, 'metric')]).toEqual(['No reading', 'No reading']);
});
