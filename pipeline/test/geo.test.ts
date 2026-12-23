import { expect, it } from 'vitest';
import type { RunGeo } from '@snowglobe/shared';
import { fallVector, markLabels, simplify, uphillBearing } from '../steps/buildGeo.ts';

it('simplifies a line, keeps its ends and drops elevation', () => {
  const l = simplify([[10, 47, 2000], [10.001, 47.000001, 1950], [10.002, 47, 1900], [10.002, 47.002, 1800]]);
  expect(l).toEqual([[10, 47], [10.002, 47], [10.002, 47.002]]);
});
it('looks back up the hill, whichever way the run was drawn', () => {
  const north = [[0, 0, 3000], [0, 0.01, 2500]]; // descends to the north
  expect(uphillBearing(fallVector(north))).toBe(180);
  expect(uphillBearing(fallVector([...north].reverse()))).toBe(180);
  expect(uphillBearing(fallVector([[0, 0, 3000], [0.01, 0, 2500]]))).toBe(270); // descends east, look west
  expect(uphillBearing([0, 0])).toBeNull();
});
it('labels only the longest piece of a trail', () => {
  const run = (name: string | null, len: number): RunGeo => ({ name, ref: null, difficulty: null, label: false, area: false, line: [[0, 0], [len, 0]] });
  const runs = [run('A', 1), run('A', 3), run('B', 1), run(null, 9)];
  markLabels(runs);
  expect(runs.map((r) => r.label)).toEqual([false, true, true, false]);
});
