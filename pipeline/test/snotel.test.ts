import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { cmToIn, inToCm, type ResortIndex } from '@snowglobe/shared';
import { dropSpikes, parseHourly, parseStations, smoothedAt, stationReadings, sumIncreases } from '../sources/snotel.ts';
import { matchStation } from '../steps/matchStations.ts';

const load = (f: string) => JSON.parse(readFileSync(new URL(`../fixtures/${f}`, import.meta.url), 'utf8'));
const stations = parseStations(load('snotel-stations.json'));
const st = (t: string) => stations.find((s) => s.triplet === t)!;
const H = 3_600_000;
const alta: ResortIndex = { key: 'way/1023308077', slug: 'alta-ski-area-us-ut', name: 'Alta Ski Area', center: [-111.62448, 40.57899], country: 'US', region: 'Utah', locality: 'Alta', minM: 2602, maxM: 3217, lifts: 11, tier: 1 };

it('settling: 35, 33, 28, 32 in is 4 in new, not -3', () => {
  expect(cmToIn(sumIncreases([35, 33, 28, 32].map(inToCm))!)).toBeCloseTo(4, 1);
});
it('a missing day makes the total unknown', () => expect(sumIncreases([10, null, 12])).toBeNull());
it('converts feet, and reads timestamps in the station offset', () => {
  expect(st('1308:UT:SNTL').elevationM).toBeCloseTo(2667, 0);
  const s = parseHourly(load('snotel-hourly.json'), stations).get('1308:UT:SNTL')!;
  expect(new Date(s.depth.at(-1)!.t).toISOString()).toBe('2026-12-23T04:00:00.000Z'); // 20:00 at UTC-8
  expect(s.depth.at(-1)!.cm).toBeCloseTo(127);
});
it('gives rolling totals from the saved Atwater readings', () => {
  const s = parseHourly(load('snotel-hourly.json'), stations).get('1308:UT:SNTL')!;
  const r = stationReadings(st('1308:UT:SNTL'), s, new Date('2026-12-23T04:47:00Z'))!;
  expect(cmToIn(r.depth.value!)).toBeCloseTo(50);
  expect([r.new24, r.new48, r.new72].map((x) => Math.round(cmToIn(x.value!)))).toEqual([8, 16, 16]);
});
it('ignores readings older than 6 hours', () => {
  const s = parseHourly(load('snotel-hourly.json'), stations).get('1308:UT:SNTL')!;
  expect(stationReadings(st('1308:UT:SNTL'), s, new Date('2026-12-23T12:00:00Z'))).toBeNull();
});
it('smooths out the false midnight jump in raw snow water', () => {
  const s = parseHourly(load('snotel-hourly.json'), stations).get('766:UT:SNTL')!;
  const midnight = Date.parse('2026-12-22T08:00:00Z');
  expect(cmToIn(s.swe.find((x) => x.t === midnight)!.cm)).toBeCloseTo(9.8);
  expect(cmToIn(smoothedAt(s.swe, midnight)!)).toBeCloseTo(8.9);
});
it('drops spikes over 60 cm in an hour, then recovers', () => {
  expect(dropSpikes([50, 200, 51, 52].map((cm, i) => ({ t: i * H, cm }))).map((x) => x.cm)).toEqual([50, 51, 52]);
  expect(dropSpikes([300, 50, 51, 52].map((cm, i) => ({ t: i * H, cm }))).map((x) => x.cm)).toEqual([50, 51, 52]);
});
it('notes when snow water rose but depth did not', () => {
  const now = new Date('2026-12-23T00:00:00Z'), t = (h: number) => now.getTime() - (30 - h) * H;
  const series = { depth: Array.from({ length: 31 }, (_, h) => ({ t: t(h), cm: 100 })), swe: Array.from({ length: 31 }, (_, h) => ({ t: t(h), cm: 20 + h / 10 })) };
  expect(stationReadings(st('1308:UT:SNTL'), series, now)!.new24.note).toMatch(/Snow water rose/);
});
it('matches Alta to a station in range; no station gives null; overrides win', () => {
  expect(matchStation(alta, stations)?.triplet).toBe('1308:UT:SNTL');
  expect(matchStation({ ...alta, center: [10, 47] }, stations)).toBeNull();
  expect(matchStation(alta, stations, { [alta.key]: null })).toBeNull();
  expect(matchStation(alta, stations, { [alta.key]: '766:UT:SNTL' })?.triplet).toBe('766:UT:SNTL');
});
