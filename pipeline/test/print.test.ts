import { existsSync, mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import type { ResortGeo, ResortIndex } from '@snowglobe/shared';
import { INK, print, SKY } from '../print/block.ts';
import type { Ground } from '../print/elevation.ts';
import { short } from '../print/mountain.ts';
import { camera, land, look, project } from '../print/view.ts';
import { drawPrints, duePrints, stamp } from '../steps/prints.ts';

/** A lone cone, 1,000 m high and 4 km wide, on flat ground. */
const n = 400, cell = 40, cone: Ground = { n, cell, center: [-120, 39], z: Float32Array.from({ length: n * n }, (_, k) => 1000 + Math.max(0, 1000 - Math.hypot(((k % n) - n / 2) * cell, (Math.floor(k / n) - n / 2) * cell) / 2)) };
const hill = land(cone, 1), north = camera({ target: [0, 0], bearing: 0, distance: 5000, z: 1400, fov: 50, w: 120, h: 80 });

it('puts things where they belong: ahead in the middle, east on the right, high up', () => {
  const top = project(north, 0, 0, 2000), east = project(north, 1000, 0, 1400);
  expect([top.u, top.ahead]).toEqual([60, 5000]);
  expect(top.v).toBeLessThan(40);
  expect(east.u).toBeGreaterThan(60);
  expect(east.v).toBe(40);
});
it('sees the cone against the sky, highest in the middle', () => {
  const { ahead, skyline } = look(hill, north), peak = skyline.indexOf(Math.min(...skyline));
  expect(Math.abs(peak - 60)).toBeLessThanOrEqual(2);
  expect(skyline[60]!).toBeLessThan(skyline[5]!);
  expect(ahead[0]).toBe(0); // sky
  expect(ahead[79 * 120 + 60]!).toBeGreaterThan(0);
});
it('cuts the side away from the light darker, and draws the same picture every time', () => {
  const draw = () => print(hill, north, { light: 90, far: 20_000, grain: 1 }).pixels, a = draw(), ink = (from: number, to: number) => { let c = 0; for (let r = 38; r < 48; r++) for (let q = from; q < to; q++) if (a[r * 120 + q] === INK) c++; return c; };
  expect(a[0]).toBe(SKY);
  expect(ink(35, 58)).toBeGreaterThan(ink(62, 85) * 2); // light from the east, below the key line
  expect(draw()).toEqual(a);
});
it('shortens lift names to what is said on the mountain', () => {
  expect(['KT22 Express', 'Headwall Express', 'Collins', 'Gondola One', 'Granite Chief (closed)', 'High Speed Quad'].map(short)).toEqual(['KT22', 'Headwall', 'Collins', 'Gondola One', 'Granite Chief', '']);
});

let dir: string;
beforeEach(() => { dir = `${mkdtempSync(join(tmpdir(), 'snowglobe-'))}/`; mkdirSync(`${dir}geo`); });
afterEach(() => rmSync(dir, { recursive: true }));
const geo = (over: Partial<ResortGeo> = {}): ResortGeo => ({ key: 'way/1', convention: 'north_america', bounds: null, bearing: 10, km: {}, website: null, runs: [], lifts: [{ name: 'A', type: 'chair_lift', line: [[-120, 39], [-120, 39.01]] }], ...over });
const resort = (slug: string, lifts: number): ResortIndex => ({ key: slug, slug, name: slug, center: [-120, 39], country: 'US', region: null, locality: null, minM: 0, maxM: 1, lifts, tier: 3 });

it('draws again only when the lifts, the view or the style changed, biggest resorts first', () => {
  for (const s of ['small', 'big']) writeFileSync(`${dir}geo/${s}.json`, JSON.stringify(geo()));
  const resorts = [resort('small', 1), resort('big', 9), resort('no-file', 5)];
  expect(duePrints(resorts, dir, {}, {}).map((j) => j.slug)).toEqual(['big', 'small']);
  expect(duePrints(resorts, dir, {}, { big: stamp(geo()), small: stamp(geo({ bearing: 11 })) }).map((j) => j.slug)).toEqual(['small']);
  expect(duePrints(resorts, dir, { big: 250 }, { big: stamp(geo()), small: stamp(geo()) })).toMatchObject([{ slug: 'big', bearing: 250 }]);
  expect(stamp(geo({ website: 'https://x.com', km: { easy: 3 } }))).toBe(stamp(geo()));
});
it('notes a resort with nothing mapped as done, so it is not tried again every hour', async () => {
  writeFileSync(`${dir}geo/empty.json`, JSON.stringify(geo({ lifts: [] })));
  const go = () => drawPrints({ resorts: [resort('empty', 0)], dir, views: {}, cache: `${dir}tiles` });
  expect(await go()).toEqual({ due: 1, drawn: 0, empty: 1, failed: [] });
  expect(existsSync(`${dir}print/empty.json`)).toBe(false);
  expect(await go()).toMatchObject({ due: 0 });
});
