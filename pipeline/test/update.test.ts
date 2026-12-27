import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { ResortIndex } from '@snowglobe/shared';
import { getJson, QuotaError } from '../http.ts';
import { taskXml } from '../schedule.ts';
import { parseEach, parseOpenMeteo } from '../sources/openmeteo.ts';
import type { Station, StationSeries } from '../sources/snotel.ts';
import { BudgetError, State } from '../state.ts';
import { batches, dataTime, dueWeather } from '../steps/due.ts';
import { update, type Deps } from '../steps/update.ts';

const H = 3_600_000, T0 = Date.parse('2026-12-23T04:44:00Z');
const loc = parseOpenMeteo(JSON.parse(readFileSync(new URL('../fixtures/openmeteo-alta-multi.json', import.meta.url), 'utf8')))[0]!;
const resort = (i: number, tier: 1 | 2 | 3): ResortIndex => ({ key: `way/${i}`, slug: `r-${i}`, name: `R${i}`, center: [-111.6, 40.6], country: 'US', region: null, locality: null, minM: 2600, maxM: 3200, lifts: 5, tier });
const station: Station = { triplet: '1:UT:SNTL', id: '1', name: 'Test', elevationM: 2700, lat: 40.6, lng: -111.6, utcOffset: -7 };

let dir: string, state: State, now: number, asked: number;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'snowglobe-')); state = new State(':memory:'); now = T0; asked = 0; vi.spyOn(console, 'error').mockImplementation(() => {}); vi.spyOn(console, 'log').mockImplementation(() => {}); });
afterEach(() => { state.db.close(); rmSync(dir, { recursive: true }); vi.restoreAllMocks(); });
const series = (at: number): Map<string, StationSeries> => new Map([[station.triplet, { depth: Array.from({ length: 80 }, (_, i) => ({ t: at - (79 - i) * H, cm: 100 })), swe: [] }]]);
const deps = (o: Partial<Deps> = {}): Deps => ({
  now: () => now, sleep: async (ms) => { now += ms; }, fetchStations: async () => [station], fetchHourly: async () => series(now), readSite: async () => { throw new Error('No reader in this test'); },
  fetchPoints: async (p, spend) => { spend(p.length); asked += p.length; return p.map(() => loc); }, ...o,
});
const run = (resorts: ResortIndex[], d = deps(), force?: ResortIndex[]) => update({ state, resorts, publicDir: `${dir}/`, deps: d, ...(force ? { force } : {}) });
const file = (p: string) => JSON.parse(readFileSync(join(dir, p), 'utf8'));
const some = (n: number, tier: 1 | 2 | 3, from = 0) => Array.from({ length: n }, (_, i) => resort(from + i, tier));

it('publishes everything, then does nothing until something is due', async () => {
  const rs = [...some(3, 1), ...some(3, 3, 3)];
  expect(await run(rs)).toMatchObject({ attempted: 6, succeeded: 6, openMeteoCalls: 9, published: true, error: null });
  expect(file('snow.json').resorts).toHaveLength(6);
  expect(file('detail/r-0.json')).toMatchObject({ station: { name: 'Test' }, summary: { depth: { value: 100, kind: 'station' } } });
  expect(file('detail/r-0.json').summit).not.toBeNull();
  expect(file('detail/r-4.json').summit).toBeNull();
  expect(file('detail/r-4.json').forecast.blocks[0]).toMatchObject({ from: '2026-12-23T04:00:00.000Z', hours: 3 });
  now += H;
  expect(await run(rs)).toBeNull();
});
it('refreshes big resorts twice a day, small ones once, and catches up after sleep in one go', () => {
  const rs = [resort(1, 1), resort(2, 3)], times = new Map(rs.map((r) => [r.key, T0]));
  const due = (h: number) => dueWeather(rs, times, T0 + h * H).map((r) => r.key);
  expect([due(11), due(12), due(24), due(72)]).toEqual([[], ['way/1'], ['way/1', 'way/2'], ['way/1', 'way/2']]);
});
it('stops at its own limit, keeps the published file, and resumes with the rest', async () => {
  const rs = some(200, 2);
  state.spend(4400, now);
  expect(await run(rs)).toMatchObject({ succeeded: 100, deferred: 100, openMeteoCalls: 100, published: false, error: null });
  expect(() => file('snow.json')).toThrow();
  now += H + 60_000;
  expect(await run(rs)).toMatchObject({ attempted: 100, succeeded: 100, published: true });
});
it('believes a quota refusal and stays away until the window has passed', async () => {
  const rs = some(60, 2);
  const log = await run(rs, deps({ fetchPoints: async () => { throw new QuotaError('Daily API request limit exceeded'); } }));
  expect(log).toMatchObject({ succeeded: 0, published: false });
  expect(state.left(Date.parse('2026-12-24T00:04:00Z'))).toBe(0);
  expect(state.left(Date.parse('2026-12-24T00:06:00Z'))).toBeGreaterThan(0);
  now += 3 * H;
  await run(rs);
  expect(asked).toBe(0);
});
it('counts every retry against the budget', async () => {
  vi.stubGlobal('fetch', async () => new Response('busy', { status: 503 }));
  await expect(getJson('http://x', { baseMs: 1, before: () => state.spend(50, now) })).rejects.toThrow('503');
  vi.unstubAllGlobals();
  expect(state.used(H, now)).toBe(200);
  expect(() => state.spend(4400, now)).toThrow(BudgetError);
});
it('skips one bad batch, but gives up when the network is gone', async () => {
  let n = 0;
  const flaky = deps({ fetchPoints: async (p, spend) => { spend(p.length); if (n++ === 1) throw new Error('HTTP 500'); return p.map(() => loc); } });
  expect(await run(some(600, 2), flaky)).toMatchObject({ succeeded: 550, failed: 50, published: true });
  n = 0;
  const off = deps({ fetchPoints: async () => { n++; throw new Error('offline'); } });
  expect(await run(some(200, 2), off, some(200, 2))).toMatchObject({ succeeded: 0, failed: 150 });
  expect(n).toBe(3);
});
it('keeps a recent sensor reading when SNOTEL fails, and drops it once it is old', async () => {
  const rs = some(2, 2), down = deps({ fetchStations: async () => { throw new Error('down'); } });
  await run(rs);
  now += 3 * H;
  expect(await run(rs, down)).toMatchObject({ error: expect.stringContaining('SNOTEL'), published: true });
  expect(file('detail/r-0.json').summary.depth).toMatchObject({ kind: 'station', value: 100 });
  now += 4 * H;
  await run(rs, down);
  expect(file('detail/r-0.json')).toMatchObject({ station: null, summary: { depth: { kind: 'modeled', value: null } } });
});
it('still publishes weather saved before the 48-hour blocks existed', async () => {
  const rs = some(1, 2);
  await run(rs);
  const { at, w } = state.weather().get('way/0')!;
  delete w.forecast.blocks;
  state.saveWeather([['way/0', at, w]]);
  now += 3 * H; // only the sensor is due, and that rewrites the file from saved weather
  expect(await run(rs)).toMatchObject({ attempted: 0, published: true, error: null });
  expect(file('detail/r-0.json').forecast.days).toHaveLength(7);
  expect(file('detail/r-0.json').forecast).not.toHaveProperty('blocks');
});
it('never lets a sensor update make old weather look new', async () => {
  const rs = some(10, 2);
  await run(rs);
  const first = file('snow.json').generatedAt;
  now += 3 * H;
  expect(await run(rs)).toMatchObject({ attempted: 0, stationMatches: 10, openMeteoCalls: 0, published: true });
  expect(file('snow.json').generatedAt).toBe(first);
  expect(dataTime(rs, new Map())).toBe(0);
});
it('lets one run in at a time, and takes over from a dead one', () => {
  expect([state.lock('a', T0), state.lock('b', T0 + 60_000), state.lock('a', T0 + 5 * 60_000), state.lock('b', T0 + 16 * 60_000)]).toEqual([true, false, true, true]);
  state.unlock('a');
  expect(state.lock('c', T0 + 17 * 60_000)).toBe(false);
});
it('accepts a variable the regional model lacks, but not a changed unit', () => {
  const nordic = structuredClone(loc), changed = structuredClone(loc);
  nordic.hourly_units.freezing_level_height = 'undefined';
  expect(parseEach([nordic, loc])[0]).toBeNull();
  nordic.hourly.freezing_level_height = nordic.hourly.freezing_level_height.map(() => null);
  changed.hourly_units.snow_depth = 'ft';
  expect(parseEach([nordic, changed, loc]).map((x) => x !== null)).toEqual([true, false, true]);
  expect(() => parseEach([changed])).toThrow('snow_depth is in ft');
});
it('loses only the unreadable resort, not its whole request', async () => {
  const d = deps({ fetchPoints: async (p) => p.map((_, i) => (i === 3 ? null : loc)) });
  expect(await run(some(20, 2), d)).toMatchObject({ succeeded: 19, failed: 1, published: true, error: 'Unreadable weather for r-3' });
});
it('never splits a resort across requests', () => {
  const b = batches([...some(3, 1), ...some(3, 2, 3)], 5);
  expect(b.map((x) => x.length)).toEqual([2, 4]);
});
it('sets up a quiet hourly task that works on battery and never wakes the PC', () => {
  const x = taskXml('PC\\a&b', 'C:\\x');
  for (const s of ['<Interval>PT1H</Interval>', '<WakeToRun>false</WakeToRun>', '<StartWhenAvailable>true</StartWhenAvailable>', '<RunLevel>LeastPrivilege</RunLevel>', 'a&amp;b', '--headless']) expect(x).toContain(s);
  // Only the morning task wakes it, and it runs once a day.
  const wake = taskXml('me', 'C:\\x', true);
  for (const s of ['<WakeToRun>true</WakeToRun>', 'T05:00:00', '<DaysInterval>1</DaysInterval>']) expect(wake).toContain(s);
  expect(wake).not.toContain('PT1H');
});
