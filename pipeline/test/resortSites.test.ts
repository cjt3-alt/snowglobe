import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { openToday, type OpenReport, type ResortIndex } from '@snowglobe/shared';
import { parseOpenMeteo } from '../sources/openmeteo.ts';
import { parseSite, ReadError, readSite, RefusedError, revelstoke, SITE_READERS, whiteface, zonedTime } from '../sources/resortSites.ts';
import { State } from '../state.ts';
import { reportDue } from '../steps/due.ts';
import { update, type Deps } from '../steps/update.ts';

const fixture = (f: string) => readFileSync(new URL(`../fixtures/${f}`, import.meta.url), 'utf8');
const white = fixture('whiteface-conditions.html'), revel = fixture('revelstoke-lifts-grooming.html');
const H = 3_600_000, NOW = Date.parse('2026-12-27T19:00:00Z'), NY = 'America/New_York';
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

it('reads Whiteface: statuses, hours, grooming and the time in its own zone', () => {
  const r = parseSite(whiteface, white, NOW);
  expect(r).toMatchObject({ sourceName: 'Whiteface', reportDay: '2026-12-27', updatedAt: '2026-12-27T18:37:00.000Z', updatedText: '1:37 PM, December 27, 2026' });
  // The scenic ride is the gondola again, so it is not a fifth lift.
  expect(r.lifts).toMatchObject({ open: 2, total: 4 });
  expect(r.lifts.list[1]).toEqual({ name: 'Face Lift', status: 'open', hours: '08:30 AM - 04:00 PM' });
  expect(r.lifts.list[2]).toMatchObject({ name: 'Summit Quad', status: 'closed' });
  // Terrain parks repeat trails, and the total is the page's own.
  expect(r.trails).toMatchObject({ open: 4, total: 6, groomed: 2, unit: 'trail' });
  expect(r.trails.list).toHaveLength(6);
  expect(r.trails.list[1]).toEqual({ name: 'Burton’s Cutoff', area: 'Main Valley Area', rating: 'more', status: 'closed', groomed: false });
  expect(r.trails.list.at(-1)).toMatchObject({ area: 'Glades and Slides', rating: 'expert', groomed: false });
});
it('reads Revelstoke as run sections, without inventing totals or a time zone', () => {
  const r = parseSite(revelstoke, revel, NOW);
  expect(r).toMatchObject({ reportDay: '2026-12-27', updatedAt: null, updatedText: '2026-12-27 01:13:12', lifts: { open: 1, total: null, list: [{ name: 'Stoke Chair', status: 'open' }] } });
  expect(r.trails).toMatchObject({ open: 5, total: null, groomed: 3, unit: 'section' });
  expect(r.trails.list.map((t) => t.status)).toEqual(['open', 'open', 'open', 'marginal', 'open', 'closed']);
  expect(r.trails.list[2]).toEqual({ name: "Devil's Club", area: 'Stoke Chair', rating: 'most', status: 'open', groomed: false });
});
it('gives nothing when a page changes or its counts do not add up', () => {
  const bad = (reader: typeof whiteface, html: string) => expect(() => parseSite(reader, html, NOW)).toThrow(ReadError);
  bad(whiteface, white.replace('<span class="primary">3</span>', '<span class="primary">2</span>'));
  bad(whiteface, white.replace('<span class="primary">4</span>', '<span class="primary">9</span>'));
  bad(whiteface, white.replaceAll('trails-row', 'other-row'));
  bad(whiteface, white.replace('December 27, 2026', 'yesterday'));
  bad(whiteface, '<html>Just a moment...</html>');
  bad(revelstoke, revel.replace('lifts-runs__timestamp', 'x'));
  bad(revelstoke, revel.replaceAll('lift-status', 'x'));
});
it('never counts an unfamiliar word as open', () => {
  const r = parseSite(revelstoke, revel.replaceAll('Marginal', 'Wind closure').replace('<tr> <th>', `${'<tr><td class="run-name">X</td><td class="run-info"><span class="status-text">Closed</span></td></tr>'.repeat(9)}<tr> <th>`), NOW);
  expect(r.trails.list.find((t) => t.name === 'Hot Sauce')!.status).toBe('unknown');
  expect(r.trails.open).toBe(4);
});
it('turns a local clock time into an instant, in summer and winter', () => {
  expect([zonedTime('2026-12-27', 0, 5, NY), zonedTime('2026-04-10', 13, 0, NY)]).toEqual(['2026-12-27T05:05:00.000Z', '2026-04-10T17:00:00.000Z']);
});
it('shows a report only on its own day', () => {
  const r = parseSite(whiteface, white, NOW);
  expect(openToday(r, NOW + 5 * H, NY)).toBe(r);
  expect(openToday(r, NOW + 12 * H, NY)).toBeNull();
  // Read this morning, but the page still has yesterday's report.
  expect(openToday({ ...r, reportDay: '2026-12-26' }, NOW, NY)).toBeNull();
  expect(openToday(null, NOW, NY)).toBeNull();
});
it('reads at most hourly by day, once at other hours, and not in summer', () => {
  const at = (s: string) => Date.parse(s);
  expect(reportDue(undefined, at('2026-12-27T04:00:00Z'), NY)).toBe(true);
  expect(reportDue(at('2026-12-27T14:00:00Z'), at('2026-12-27T14:30:00Z'), NY)).toBe(false);
  expect(reportDue(at('2026-12-27T14:00:00Z'), at('2026-12-27T15:00:00Z'), NY)).toBe(true);
  expect(reportDue(at('2026-12-27T22:30:00Z'), at('2026-12-28T00:30:00Z'), NY)).toBe(false);
  expect(reportDue(at('2026-12-27T22:30:00Z'), at('2026-12-28T06:00:00Z'), NY)).toBe(true);
  // Refused at 9 am: not asked again until the next day.
  expect(reportDue(at('2026-12-27T14:00:00Z'), at('2026-12-27T17:00:00Z'), NY, true)).toBe(false);
  expect(reportDue(at('2026-12-27T14:00:00Z'), at('2026-12-28T12:00:00Z'), NY, true)).toBe(true);
  expect(reportDue(undefined, at('2026-07-04T14:00:00Z'), NY)).toBe(false);
});
it('visits once, and tells a refusal from a bad connection', async () => {
  const answer = (status: number, body = '', url = whiteface.url) => { const f = vi.fn(async () => Object.defineProperty(new Response(body, { status }), 'url', { value: url })); vi.stubGlobal('fetch', f); return f; };
  const ok = answer(200, white);
  expect((await readSite(whiteface, NOW)).lifts.open).toBe(2);
  expect(ok).toHaveBeenCalledTimes(1);
  for (const no of [401, 403, 429]) { const f = answer(no); await expect(readSite(whiteface, NOW)).rejects.toThrow(RefusedError); expect(f).toHaveBeenCalledTimes(1); }
  answer(404); await expect(readSite(whiteface, NOW)).rejects.not.toBeInstanceOf(RefusedError);
  answer(200, white, 'https://whiteface.com/login/'); await expect(readSite(whiteface, NOW)).rejects.toThrow(ReadError);
  const down = answer(503); await expect(readSite(whiteface, NOW)).rejects.not.toBeInstanceOf(ReadError);
  expect(down).toHaveBeenCalledTimes(1);
});
it('visits only the resorts on the list, and not Whiteface, which refused us', () => {
  const slugs = JSON.parse(readFileSync(new URL('../data/slugs.json', import.meta.url), 'utf8'));
  expect(Object.keys(SITE_READERS).map((k) => slugs[k])).toEqual(['revelstoke-mountain-resort-ca-bc']);
});

let dir: string, state: State;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'snowglobe-')); state = new State(':memory:'); });
afterEach(() => { state.db.close(); rmSync(dir, { recursive: true }); });
it('puts the report in the detail file, keeps it through a network error, and drops it when the page cannot be read', async () => {
  const loc = parseOpenMeteo(JSON.parse(fixture('openmeteo-alta-multi.json')))[0]!;
  const resort = (key: string, slug: string): ResortIndex => ({ key, slug, name: slug, center: [-73.9, 44.4], country: 'US', region: null, locality: null, minM: 370, maxM: 1400, lifts: 11, tier: 1 });
  const resorts = [resort('way/475720359', 'revelstoke'), resort('way/1', 'other')];
  let now = NOW, read: Deps['readSite'] = async (reader, at): Promise<OpenReport> => parseSite(reader, revel, at);
  const deps: Deps = { now: () => now, sleep: async () => {}, fetchStations: async () => [], fetchHourly: async () => new Map(), fetchPoints: async (p, spend) => { spend(p.length); return p.map(() => loc); }, readSite: (...a) => read(...a) };
  const go = () => update({ state, resorts, publicDir: `${dir}/`, deps }), detail = (s: string) => JSON.parse(readFileSync(join(dir, `detail/${s}.json`), 'utf8'));
  expect(await go()).toMatchObject({ published: true, error: null });
  expect(detail('revelstoke').open).toMatchObject({ readAt: '2026-12-27T19:00:00.000Z', lifts: { open: 1, total: null } });
  expect(detail('other')).not.toHaveProperty('open');

  now += H; read = async () => { throw new Error('offline'); };
  // The rest of the update still counts as a success.
  expect(await go()).toMatchObject({ published: true, error: null, pageErrors: 'revelstoke: Error: offline' });
  expect(detail('revelstoke').open.readAt).toBe('2026-12-27T19:00:00.000Z');

  now += H; read = async () => { throw new ReadError('Page changed: no lifts count'); };
  expect(await go()).toMatchObject({ attempted: 0, openMeteoCalls: 0, published: true });
  expect(detail('revelstoke').open).toBeNull();
  now += H / 4;
  expect(await go()).toBeNull();

  now += H; read = async () => { throw new RefusedError('HTTP 403'); };
  expect(await go()).toMatchObject({ published: true, error: null, pageErrors: 'revelstoke: refused, Error: HTTP 403' });
  now += H * 1.2; let asked = 0; read = async () => { asked++; throw new RefusedError('HTTP 403'); };
  await go();
  expect(asked).toBe(0);
});
