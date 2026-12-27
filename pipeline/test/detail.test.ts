import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { formatTemp, formatWind, hideModeledDepth, snowBands, type Reading, type SnowSummary } from '@snowglobe/shared';
import { conditionsAt, forecastBlocks, forecastDays, modeledReadings, parseOpenMeteo } from '../sources/openmeteo.ts';
import { mergeSnow } from '../steps/buildSnow.ts';

const loc = parseOpenMeteo(JSON.parse(readFileSync(new URL('../fixtures/openmeteo-alta-multi.json', import.meta.url), 'utf8')))[0]!;
const now = new Date('2026-12-23T04:44:00Z');
const r = (value: number | null, kind: Reading['kind'] = 'station'): Reading => ({ value, kind, sourceName: 'x', observedAt: '2026-12-23T04:00:00Z' });
const sum = (a: Reading, b: Reading, c: Reading, d = r(100)): SnowSummary => ({ key: 'k', new24: a, new48: b, new72: c, next72: r(0, 'modeled'), depth: d });

it('cuts the forecast into local days, and midnight belongs to the day before', () => {
  const t0 = Date.parse('2026-12-23T00:00:00Z'), time = Array.from({ length: 72 }, (_, i) => new Date(t0 + i * 3_600_000).toISOString().slice(0, 16));
  const flat = { ...loc, hourly: { ...loc.hourly, time, snowfall: time.map(() => 1) } };
  // 04:00Z is 21:00 in Denver: three hours of the 22nd are left, then full days.
  expect(forecastDays(flat, 'America/Denver', now, 3)).toMatchObject([{ date: '2026-12-22', cm: 3 }, { date: '2026-12-23', cm: 24 }, { date: '2026-12-24', cm: 24 }]);
  expect(forecastDays(flat, 'Asia/Tokyo', now, 1)).toMatchObject([{ date: '2026-12-23', cm: 11 }]);
});
it('gives the warmest hour and strongest gust while the lifts run, for hours still to come', () => {
  const t0 = Date.parse('2026-12-23T00:00:00Z'), time = Array.from({ length: 72 }, (_, i) => new Date(t0 + i * 3_600_000).toISOString().slice(0, 16));
  // In Denver, 15:00Z is 8 am and 23:00Z is 4 pm. The value is the hour of the day in UTC, so 4 pm is the most and the night is ignored.
  const clock = { ...loc, hourly: { ...loc.hourly, time, snowfall: time.map(() => 0), temperature_2m: time.map((t) => (t.endsWith('T00:00') ? 99 : Number(t.slice(11, 13)) - 30)), wind_gusts_10m: time.map((t) => (t.endsWith('T15:00') ? 99 : Number(t.slice(11, 13)))) } };
  const days = forecastDays(clock, 'America/Denver', now, 2);
  expect(days[0]).toMatchObject({ date: '2026-12-22', highC: null, gustKmh: null }); // 9 pm: today's lifts have closed
  expect(days[1]).toMatchObject({ date: '2026-12-23', highC: -7, gustKmh: 23 });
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

const hourly = (from: string, n: number, over: Partial<typeof loc.hourly> = {}) => {
  const time = Array.from({ length: n }, (_, i) => new Date(Date.parse(from) + i * 3_600_000).toISOString().slice(0, 16)), all = (v: number) => time.map(() => v);
  return { ...loc, hourly: { ...loc.hourly, time, snowfall: all(1), temperature_2m: all(-5), wind_speed_10m: all(10), wind_gusts_10m: all(30), ...over } };
};
it('cuts the coming hours into four-hour local blocks, starting with what is left of this one', () => {
  // 04:00Z is 21:00 in Denver, so three hours are left before midnight.
  const b = forecastBlocks(hourly('2026-12-23T00:00:00Z', 200), 'America/Denver', now);
  expect(b.slice(0, 2)).toEqual([
    { from: '2026-12-23T04:00:00.000Z', hours: 3, cm: 3, tempC: -5, windKmh: 10, gustKmh: 30 },
    { from: '2026-12-23T07:00:00.000Z', hours: 4, cm: 4, tempC: -5, windKmh: 10, gustKmh: 30 },
  ]);
  // Enough that a file 24 hours old still covers the next 48.
  const last = b.at(-1)!;
  expect(Date.parse(last.from) + last.hours * 3_600_000).toBeGreaterThanOrEqual(Date.parse('2026-12-23T04:00:00Z') + 72 * 3_600_000);
});
it('adds up snow, averages temperature and wind, and keeps the strongest gust', () => {
  const at = (...v: number[]) => Array.from({ length: 12 }, (_, i) => v[i - 8] ?? 0); // the block from 07:00Z to 11:00Z is indexes 8 to 11
  const b = forecastBlocks(hourly('2026-12-23T00:00:00Z', 12, { snowfall: at(0.5, 0, 1, 0), temperature_2m: at(-8, -6, -4, -2), wind_speed_10m: at(10, 20, 30, 40), wind_gusts_10m: at(20, 70, 30, 40) }), 'America/Denver', now)[1];
  expect(b).toEqual({ from: '2026-12-23T07:00:00.000Z', hours: 4, cm: 1.5, tempC: -5, windKmh: 25, gustKmh: 70 });
});
it('leaves a block value unknown when an hour of it is missing, without touching the others', () => {
  const snowfall = Array.from({ length: 12 }, (_, i) => (i === 9 ? null : 1));
  expect(forecastBlocks(hourly('2026-12-23T00:00:00Z', 12, { snowfall }), 'America/Denver', now)).toMatchObject([{ cm: 3 }, { cm: null, tempC: -5 }]);
});
it('keeps blocks whole across a clock change and in half-hour zones', () => {
  // US clocks go back at 09:00Z on 2026-11-01, so midnight to 4 AM lasts five hours.
  const us = forecastBlocks(hourly('2026-11-01T00:00:00Z', 24), 'America/New_York', new Date('2026-11-01T03:10:00Z'));
  expect(us.slice(0, 3).map((x) => [x.from.slice(11, 13), x.hours])).toEqual([['03', 1], ['04', 5], ['09', 4]]);
  const india = forecastBlocks(hourly('2026-12-23T00:00:00Z', 24), 'Asia/Kolkata', now);
  expect(india.slice(1, -1).every((x) => x.hours === 4)).toBe(true);
});
