import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cmToIn, ResortDetail, SeasonFile, type ResortIndex } from '@snowglobe/shared';
import { inScope, loadScope, shown, WORLD } from '../scope.ts';
import { hourlyAt, modeledOvernight, nightWindow, paceMs, parseOpenMeteo, pastCost } from '../sources/openmeteo.ts';
import { parseDaily, parseHourly, parseStations, stationOvernight } from '../sources/snotel.ts';
import { BudgetError, LIMITS, State } from '../state.ts';
import { bestNight } from '../steps/buildSnow.ts';
import { batches, cost, dueWeather } from '../steps/due.ts';
import type { HistoryRow } from '../steps/history.ts';
import { fillSeason, seasonOf, seasonStart, type live } from '../steps/season.ts';
import { update, type Deps } from '../steps/update.ts';

const H = 3_600_000, load = (f: string) => JSON.parse(readFileSync(new URL(`../fixtures/${f}`, import.meta.url), 'utf8'));
const loc = parseOpenMeteo(load('openmeteo-alta-multi.json'))[0]!, stations = parseStations(load('snotel-stations.json')), atwater = stations.find((s) => s.triplet === '1308:UT:SNTL')!;
const FOCUS = { ...WORLD, focus: true };
const resort = (i: number, country = 'US', tier: 1 | 2 | 3 = 3): ResortIndex => ({ key: `way/${i}`, slug: `r-${i}`, name: `R${i}`, center: [-111.6, 40.6], country, region: null, locality: null, minM: 2600, maxM: 3200, lifts: 1, tier });
const night = (tz: string, now: string) => { const w = nightWindow(tz, new Date(now)); return [w.from, w.to, w.endOfTomorrow].map((t) => new Date(t).toISOString().slice(0, 16)); };

it('last night runs from 4 pm yesterday to 8 am, or to now when it is earlier', () => {
  expect(night('America/Denver', '2026-12-23T13:10:00Z')).toEqual(['2026-12-22T23:00', '2026-12-23T13:00', '2026-12-25T07:00']);
  expect(night('America/Denver', '2026-12-23T22:10:00Z')).toEqual(['2026-12-22T23:00', '2026-12-23T15:00', '2026-12-25T07:00']);
  // 8 pm: still last night, not the one that has just begun.
  expect(night('America/Denver', '2026-12-24T03:10:00Z')).toEqual(['2026-12-22T23:00', '2026-12-23T15:00', '2026-12-25T07:00']);
  // The night the clocks go forward is an hour shorter.
  expect(night('America/Denver', '2026-03-08T20:10:00Z').slice(0, 2)).toEqual(['2026-03-07T23:00', '2026-03-08T14:00']);
});
it('adds up the modeled night, and leaves it unknown with hours missing', () => {
  const now = new Date('2026-12-23T13:10:00Z'), r = modeledOvernight(loc, 'America/Denver', now), i = loc.hourly.time.indexOf('2026-12-22T23:00');
  expect(r.value).toBeCloseTo(loc.hourly.snowfall.slice(i + 1, i + 15).reduce<number>((a, b) => a + b!, 0), 2);
  const gap = { ...loc, hourly: { ...loc.hourly, snowfall: loc.hourly.snowfall.map((v, j) => (j > i && j < i + 4 ? null : v)) } };
  expect(modeledOvernight(gap, 'America/Denver', now)).toMatchObject({ value: null, note: '3 of 14 hours missing' });
});
it('reads the night at the sensor, and says nothing when it is too short', () => {
  const s = parseHourly(load('snotel-hourly.json'), stations).get('1308:UT:SNTL')!, now = new Date('2026-12-22T15:10:00Z');
  const r = stationOvernight(atwater, s, nightWindow('America/Denver', now), now)!;
  expect(r).toMatchObject({ kind: 'station', from: '2026-12-21T23:00:00.000Z', to: '2026-12-22T15:00:00.000Z' });
  expect(cmToIn(r.value!)).toBeGreaterThanOrEqual(0);
  const start = Date.parse('2026-12-21T23:00:00Z');
  expect(stationOvernight(atwater, s, { from: start, to: start + 2 * H }, now)).toBeNull();
});
it('prefers the sensor for the same night, and the newer night otherwise', () => {
  const n = (kind: 'station' | 'modeled', from: string, value: number | null = 5) => ({ kind, value, from, to: from, observedAt: from, sourceName: 'x' });
  const [a, b] = ['2026-12-22T23:00:00.000Z', '2026-12-23T23:00:00.000Z'];
  expect(bestNight(n('modeled', a), n('station', a))!.kind).toBe('station');
  expect(bestNight(n('modeled', b), n('station', a))!.kind).toBe('modeled');
  expect(bestNight(n('modeled', a), n('station', b))!.kind).toBe('station');
  expect(bestNight(n('modeled', a), n('station', a, null))!.kind).toBe('modeled');
});
it('lists every hour from 4 pm yesterday to the end of tomorrow', () => {
  const h = hourlyAt(loc, 'mid', 2909, 'America/Denver', new Date('2026-12-23T13:10:00Z')), p = h.places[0]!, i = loc.hourly.time.indexOf('2026-12-23T00:00');
  expect([h.from, p.cm.length, p.tempC.length]).toEqual(['2026-12-22T23:00:00.000Z', 56, 56]);
  expect(p.tempC[0]).toBe(loc.hourly.temperature_2m[i]);
});

it('starts the season on November 1, and has none in summer', () => {
  expect(['2026-11-01', '2026-12-27', '2027-04-02', '2026-10-31', '2027-07-01'].map(seasonStart)).toEqual(['2026-11-01', '2026-11-01', '2026-11-01', null, null]);
});
const days = (kind: HistoryRow['kind'], n: number, newCm: number | null = 2): HistoryRow[] => Array.from({ length: n }, (_, i) => ({ key: 'k', kind, day: new Date(Date.parse('2026-11-01') + i * 24 * H).toISOString().slice(0, 10), newCm, depthCm: 50, sweCm: null }));
it('keeps station and modeled days apart, and never publishes modeled depth', () => {
  const s = seasonOf('k', [...days('station', 20, 3), ...days('modeled', 20)], '2026-11-21', 'SNOTEL 1 Test')!;
  expect(s.total).toMatchObject({ value: 60, kind: 'station', from: '2026-11-01' });
  expect(s.file.station!.days[0]).toEqual({ date: '2026-11-01', cm: 3, depthCm: 50 });
  expect(s.file.modeled!.days[0]).toEqual({ date: '2026-11-01', cm: 2 });
});
it('has no total with over a tenth of the season missing', () => {
  expect(seasonOf('k', days('modeled', 17), '2026-11-21', null)!.total).toMatchObject({ value: null, note: '3 of 20 days missing' });
  // A new sensor with few days: the complete modeled season is used, whole.
  expect(seasonOf('k', [...days('station', 5), ...days('modeled', 20)], '2026-11-21', 'S')!.total).toMatchObject({ value: 40, kind: 'modeled' });
});
it('reads daily sensor values as the end of each day, and settling is not negative snow', () => {
  const got = parseDaily(load('snotel-daily.json'), '2026-12-19').get('1308:UT:SNTL')!;
  expect(got.map((d) => [d.day, Math.round(cmToIn(d.newCm!)), Math.round(cmToIn(d.depthCm!))])).toEqual([['2026-12-19', 0, 35], ['2026-12-20', 0, 34], ['2026-12-21', 8, 42]]);
});

let dir: string, state: State, now: number;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'snowglobe-')); state = new State(':memory:'); now = Date.parse('2026-12-23T13:10:00Z'); vi.spyOn(console, 'log').mockImplementation(() => {}); });
afterEach(() => { state.db.close(); rmSync(dir, { recursive: true }); vi.restoreAllMocks(); });
const file = (p: string) => JSON.parse(readFileSync(join(dir, p), 'utf8'));
const deps: Deps = { now: () => now, sleep: async () => {}, fetchStations: async () => [], fetchHourly: async () => new Map(), readSite: async () => { throw new Error('No reader in this test'); }, fetchPoints: async (p, spend) => { spend(p.length); return p.map(() => loc); } };

const pastDeps = (o: Partial<typeof live> = {}): typeof live => ({
  now: () => now, sleep: async () => {}, fetchStations: async () => [], fetchDaily: async () => new Map(),
  fetchPast: async (p, n, spend) => { spend(p.length * pastCost(n)); const t0 = Math.floor(now / (24 * H)) * 24 * H - n * 24 * H, time = Array.from({ length: (n + 1) * 24 }, (_, i) => new Date(t0 + i * H).toISOString().slice(0, 16)); return p.map(() => ({ hourly: { time, snowfall: time.map(() => 1), snow_depth: time.map(() => null) } })); }, ...o,
});
it('fills the season once, without touching saved days', async () => {
  const rs = [resort(1), resort(2)];
  state.saveHistory([{ key: 'way/1', kind: 'modeled', day: '2026-12-20', newCm: 7, depthCm: 9, sweCm: null }]);
  expect(await fillSeason({ state, resorts: rs, deps: pastDeps() })).toMatchObject({ modeled: 2, left: 0, error: null });
  const h = state.history('way/1');
  expect([h[0]!.day, h.at(-1)!.day, h.length]).toEqual(['2026-11-01', '2026-12-22', 52]);
  expect(h.find((d) => d.day === '2026-12-20')).toMatchObject({ newCm: 7, depthCm: 9 });
  expect(await fillSeason({ state, resorts: rs, deps: pastDeps() })).toMatchObject({ modeled: 0, left: 0 });
});
it('stops filling at the call limit and continues later', async () => {
  const rs = Array.from({ length: 100 }, (_, i) => resort(i));
  state.spend(4_250, now);
  expect(await fillSeason({ state, resorts: rs, deps: pastDeps() })).toMatchObject({ modeled: 40, left: 60, error: expect.stringContaining('Own limit') });
  now += 2 * H;
  expect(await fillSeason({ state, resorts: rs, deps: pastDeps() })).toMatchObject({ modeled: 60, left: 0, error: null });
});

it('without focus, the calls and snow.json stay as they were, and the new parts wait in the detail file', async () => {
  const rs = [resort(1), resort(2, 'FR'), resort(3, 'US', 1)];
  expect(await update({ state, resorts: rs, publicDir: `${dir}/`, deps })).toMatchObject({ openMeteoCalls: 4, published: true });
  expect(Object.keys(file('snow.json').resorts[0])).toEqual(['key', 'new24', 'new48', 'new72', 'next72', 'depth']);
  expect(ResortDetail.parse(file('detail/r-1.json'))).toMatchObject({ base: null, summary: { overnight: { kind: 'modeled' }, season: { value: null } } });
  expect(SeasonFile.parse(file('season/r-1.json')).modeled!.days.length).toBeGreaterThan(0);
  expect(() => file('season/r-2.json')).toThrow();
});
it('with focus, reads three heights and puts the night and the season in snow.json', async () => {
  const rs = shown(FOCUS, [resort(1), resort(2, 'FR'), resort(3, 'CA', 1)]);
  expect(rs.map((r) => r.country)).toEqual(['US', 'CA']);
  expect(await update({ state, resorts: rs, publicDir: `${dir}/`, deps, scope: FOCUS })).toMatchObject({ openMeteoCalls: 6, published: true });
  const d = ResortDetail.parse(file('detail/r-1.json'));
  expect(d.base!.elevationM).toBe(2600);
  expect(d.hours!.places.map((p) => [p.place, p.elevationM])).toEqual([['mid', 2900], ['summit', 3200], ['base', 2600]]);
  expect(file('snow.json').resorts[0]).toMatchObject({ overnight: { from: '2026-12-22T23:00:00.000Z' }, season: { from: '2026-11-01' } });
});
it('skips a resort that is mapped twice', () => {
  const s = loadScope();
  expect(s.countries).toEqual(['US', 'CA']);
  expect([inScope(s, { key: 'way/682228180', country: 'US' }), inScope(s, { key: 'way/1367311040', country: 'US' })]).toEqual([false, true]);
});
it('refreshes 644 resorts at three heights four times a day inside the limits', () => {
  const rs = Array.from({ length: 644 }, (_, i) => resort(i)), times = new Map<string, number>(), T0 = Date.parse('2026-12-23T04:07:00Z'), sent: [number, number][] = [];
  let worst = 0;
  for (let h = 0; h < 72; h++) {
    let t = T0 + h * H;
    for (const b of batches(dueWeather(rs, times, t, true), 50, true)) {
      const n = b.reduce((x, r) => x + cost(r, true), 0);
      try { state.spend(n, t); } catch (e) { expect(e).not.toBeInstanceOf(BudgetError); throw e; }
      sent.push([t, n]);
      for (const r of b) { worst = Math.max(worst, t - (times.get(r.key) ?? t)); times.set(r.key, t); }
      t += paceMs(n);
    }
  }
  expect(sent.reduce((a, [, n]) => a + n, 0) / 3).toBe(7_728);
  expect(7_728 * 30).toBeLessThan(LIMITS[2].max);
  expect(worst / H).toBeLessThan(6.5);
});
