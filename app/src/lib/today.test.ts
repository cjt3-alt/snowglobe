import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { ResortDetail, SeasonFile, type Reading, type SnowSummary } from '@snowglobe/shared';
import { answer, lastNight, newSnow, said, seasonOf, skiDay, when } from './today.ts';

const read = (p: string) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
/** Alta on the morning of December 22, 7:10 am, made from the saved responses in pipeline/fixtures. */
const alta = ResortDetail.parse(read('../../e2e/alta-morning.json')), tz = alta.tz, now = Date.parse('2026-12-22T14:20:00Z');
const r = (value: number | null, kind: Reading['kind'] = 'station'): Reading => ({ value, kind, sourceName: 'x', observedAt: '2026-12-22T14:00:00Z' });
const snow = (a: number | null, b: number | null, c: number | null, kind: Reading['kind'] = 'station'): SnowSummary => ({ key: 'k', new24: r(a, kind), new48: r(b, kind), new72: r(c, kind), next72: r(0, 'modeled'), depth: r(null) });

it('says times the way people do', () => {
  expect(when('2026-12-22T14:00:00Z', tz, now)).toBe('at 7 am');
  expect(when('2026-12-21T19:00:00Z', tz, now)).toBe('yesterday at noon');
  expect(when('2026-12-19T19:00:00Z', tz, now)).toBe('Saturday at noon');
  expect(when('2026-12-10T19:00:00Z', tz, now)).toBe('on December 10');
});
it('says amounts in words', () => expect([said(33, 'imperial'), said(2.6, 'imperial'), said(0.5, 'imperial'), said(33, 'metric')]).toEqual(['13 inches', '1 inch', 'under an inch', '33 cm']));

it('leads with last night on the morning after it, and never on another day', () => {
  expect(newSnow(alta.summary, tz, now).lead).toMatchObject({ label: 'overnight, since 4 pm', reading: { value: 7.62, kind: 'station' } });
  expect(newSnow(alta.summary, tz, now).rest).toHaveLength(3);
  expect(lastNight(alta.summary, tz, now + 24 * 3_600_000)).toBeNull();
});
it('leads with the shortest stretch that has snow in it, and with the longest on a dry day', () => {
  expect(newSnow(snow(0, 1, 20), tz, now).lead!.label).toBe('in the last 3 days');
  expect(newSnow(snow(5, 9, 20), tz, now).lead!.label).toBe('in the last 24 hours');
  expect(newSnow(snow(0, 0, 0), tz, now).lead).toMatchObject({ label: 'in the last 3 days', reading: { value: 0 } });
  expect(newSnow(snow(null, null, null), tz, now).lead).toBeNull();
});
it('answers in one sentence, and says when it is a guess or unknown', () => {
  const days = [{ date: '2026-12-22', cm: 0 }, { date: '2026-12-23', cm: 0 }, { date: '2026-12-24', cm: 12.7 }];
  const say = (s: SnowSummary) => answer(s, days, tz, now, 'imperial');
  expect(say(snow(33, 33, 33))).toBe('13 inches fell in the last day. No snow until Thursday, then about 5 inches that day.');
  expect(say(snow(33, 33, 33, 'modeled'))).toMatch(/^About 13 inches fell in the last day\./);
  expect(say(snow(0, 0, 0))).toMatch(/^No new snow in the last 3 days\./);
  expect(say(snow(0, 0, 0, 'modeled'))).toMatch(/^Probably no new snow/);
  expect(say(snow(0, 0, 0.5))).toMatch(/^Only under an inch fell/);
  expect(say(snow(null, null, null))).toMatch(/^There is no reading of new snow right now\./);
});

it('shows the lifts\u2019 day in 2-hour steps, and tomorrow after 4 pm', () => {
  const at = (iso: string) => skiDay(alta.hours!, tz, Date.parse(iso))!, hour = (ms: number) => new Date(ms).toISOString().slice(5, 13), top = alta.hours!.places.find((p) => p.place === 'summit')!;
  const today = at('2026-12-22T17:20:00Z');
  expect(today.places.map((p) => p.place)).toEqual(['summit', 'mid']);
  expect(today.rows.map((x) => hour(x.at))).toEqual(['12-22T15', '12-22T17', '12-22T19', '12-22T21', '12-22T23']);
  expect(today.rows.map((x) => x.now)).toEqual([false, true, false, false, false]);
  // Item i ends i + 1 hours after `from`: 8 am is item 15 from 4 pm the day before.
  expect(today.rows[0]).toMatchObject({ tempC: { summit: top.tempC[15] }, windKmh: top.windKmh[15] });
  const later = at('2026-12-22T23:30:00Z');
  expect([later.tomorrow, hour(later.rows[0]!.at), later.rows.some((x) => x.now)]).toEqual([true, '12-23T15', false]);
  expect(skiDay(alta.hours!, tz, Date.parse('2026-12-26T17:00:00Z'))).toBeNull();
});
it('keeps an unknown hour unknown', () => {
  const h = structuredClone(alta.hours!);
  for (const p of h.places) p.cm[15] = null;
  expect(skiDay(h, tz, now)!.rows[0]!.cm).toBeNull();
});

it('takes the season from the sensor when it knows most days, and never mixes', () => {
  const file = SeasonFile.parse(read('../../sample-data/season/palisades-tahoe-olympic-valley-us-ca.json')), s = seasonOf(file)!;
  expect(s.kind).toBe('station');
  expect(s.total).toBeCloseTo(file.station!.days.reduce((n, d) => n + (d.cm ?? 0), 0));
  const holes = { ...file, station: { ...file.station!, days: file.station!.days.map((d, i) => (i % 2 ? { ...d, cm: null } : d)) } };
  expect(seasonOf(holes)!.kind).toBe('modeled');
  expect(seasonOf({ ...holes, modeled: null })).toMatchObject({ kind: 'station', total: null });
  expect(seasonOf({ ...file, station: null, modeled: null })).toBeNull();
});
