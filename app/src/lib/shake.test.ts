import type { Reading, ResortIndex, SnowSummary } from '@snowglobe/shared';
import { describe, expect, it } from 'vitest';
import { landings, pickLanding, shakeDetector } from './shake.ts';

const resort = (key: string) => ({ key, slug: key, name: key, lifts: 5 }) as ResortIndex;
const r = (value: number | null): Reading => ({ value, kind: 'modeled', sourceName: 'Open-Meteo', observedAt: '2026-12-23T05:00:00Z' });
const world = (x: Record<string, number | null>) => ({ list: Object.keys(x).map(resort), snow: new Map(Object.entries(x).map(([key, v]): [string, SnowSummary] => [key, { key, new24: r(null), new48: r(null), new72: r(v), next72: r(99), depth: r(null) }])) });
const keys = (l: ResortIndex[]) => l.map((x) => x.key).join('');

describe('where a shake lands', () => {
  it('needs 6 in, and falls back to the top of the list', () => {
    const a = world({ a: 15.3, b: 15.2, c: 40, d: null });
    expect(keys(landings(a.list, a.snow))).toBe('ac');
    const b = world({ a: 2, b: 9, c: 0, d: null });
    expect(keys(landings(b.list, b.snow))).toBe('ba');
    const c = world({ a: 0, b: null });
    expect(pickLanding(landings(c.list, c.snow), null)).toBeNull();
  });
  it('does not repeat itself', () => {
    const l = ['a', 'b'].map(resort);
    for (const x of [0, 0.5, 0.99]) expect(pickLanding(l, 'a', () => x)!.key).toBe('b');
    expect(pickLanding([l[0]!], 'a')!.key).toBe('a');
  });
});

describe('phone motion', () => {
  const fires = (hz: number, push: number, ms = 1500) => { const f = shakeDetector(); let n = 0; for (let t = 0; t < ms; t += 16) if (f([push * Math.sin((2 * Math.PI * hz * t) / 1000), 0, 9.8], t)) n++; return n; };
  it('fires once for a real shake', () => { expect(fires(4, 20)).toBe(1); });
  it('ignores walking, lying still and one knock', () => {
    expect(fires(2, 4)).toBe(0);
    expect(fires(0, 0)).toBe(0);
    const f = shakeDetector();
    expect([[0, 0, 9.8], [30, 0, 9.8], [-20, 0, 9.8], [0, 0, 9.8]].some((a, i) => f(a as [number, number, number], i * 16))).toBe(false);
  });
});
