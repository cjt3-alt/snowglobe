import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import type { Reading, SnowSummary } from '@snowglobe/shared';
import { spread, stakeScale } from '../lib/stake.ts';
import { SnowStake } from './SnowStake.tsx';

const r = (value: number | null, kind: Reading['kind']): Reading => ({ value, kind, sourceName: 'x', observedAt: '2026-12-23T04:00:00Z' });
const snow = (kind: Reading['kind'], depth: number | null, depthKind = kind): SnowSummary => ({ key: 'k', new24: r(20.32, kind), new48: r(40.64, kind), new72: r(40.64, kind), next72: r(0, 'modeled'), depth: r(depth, depthKind) });
const draw = (s: SnowSummary) => renderToStaticMarkup(<SnowStake snow={s} units="imperial" />);

it('describes a sensor depth in words', () => expect(draw(snow('station', 127))).toContain('aria-label="Snow depth 50 in, station. 16 in of new snow in the last 72 hours, station."'));
it('uses a storm table when only new snow is known, and says there is no reliable depth', () => {
  const html = draw(snow('modeled', null));
  expect(html).toContain('No reliable snow depth here. 16 in of new snow in the last 72 hours, modeled.');
  expect(html).toContain('data-stake="storm"');
  expect(html).toContain('Last 72 hours</text>');
  expect(html).not.toContain('depth unknown');
});
it('uses a ground stake when the depth is known', () => {
  const html = draw(snow('station', 127));
  expect(html).toContain('data-stake="ground"');
  expect(html).toContain('24 to 48 h');
});
it('never layers new snow into a depth from another source', () => {
  const html = draw(snow('modeled', 127, 'station'));
  expect(html).toContain('data-stake="ground"');
  expect(html).not.toContain('24 to 48 h');
});
it('draws no stake without a reading, and a bare one for 0', () => {
  const none = snow('modeled', null);
  expect(draw({ ...none, new24: r(null, 'modeled'), new48: r(null, 'modeled'), new72: r(null, 'modeled') })).toBe('');
  for (const depth of [null, 0]) {
    const html = draw({ ...snow('station', depth), new24: r(0, 'station'), new48: r(0, 'station'), new72: r(0, 'station') });
    expect(html).toContain('class="mark"');
    expect(html).toContain('0 in');
    expect(html).not.toContain('snow-line');
  }
});
it('shows the 72 hour total alone when the days are missing', () => {
  const html = draw({ ...snow('modeled', null), new24: r(null, 'modeled') });
  expect(html).toContain('Last 72 h<');
  expect(html).not.toContain('Last 24 h');
});
it('dashes the snow line for modeled snow only', () => {
  const line = (html: string) => html.match(/<path class="snow-line"[^>]*>/)![0];
  expect(line(draw(snow('modeled', null)))).toContain('stroke-dasharray');
  expect(line(draw(snow('station', null)))).not.toContain('stroke-dasharray');
});

// Reads the drawing back like a person would: where does the level snow line cross the painted marks?
const readOff = (html: string) => {
  const marks = [...html.matchAll(/class="mark" data-mark="([\d.]+)" x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)"/g)].map((m) => m.slice(1).map(Number) as [number, number, number, number, number]);
  const [v, x, y, w, h] = marks[0]!, d = html.match(/class="snow-line" d="([^"]+)"/)![1]!;
  const [from, at, to] = d.match(/^M([\d.]+) ([\d.]+)H([\d.]+)|(?<= )([\d.]+) ([\d.]+)H([\d.]+)/)!.slice(1).filter(Boolean).map(Number) as [number, number, number];
  expect(from).toBeLessThanOrEqual(x);
  expect(to).toBeGreaterThanOrEqual(x + w);
  return ((y + h - at) / h) * v;
};
it.each(['imperial', 'metric'] as const)('lines the snow up with the painted scale, in %s', (units) => {
  const show = (cm: number) => (units === 'imperial' ? cm / 2.54 : cm);
  for (const cm of [0.5, 6.93, 40.64, 65.24, 127, 279.4, 1500]) {
    for (const kind of ['station', 'modeled'] as const) {
      const none = snow(kind, null), html = (s: SnowSummary) => renderToStaticMarkup(<SnowStake snow={s} units={units} />);
      expect(readOff(html(snow(kind, cm)))).toBeCloseTo(show(cm), 5);
      expect(readOff(html({ ...none, new24: r(0, kind), new48: r(0, kind), new72: r(cm, kind) }))).toBeCloseTo(show(cm), 5);
    }
  }
});
it('paints ground numbers down to the soil, whole, and never on the wrong side of the snow line', () => {
  for (const units of ['imperial', 'metric'] as const) for (let cm = 1; cm < 900; cm += 3) {
    const html = renderToStaticMarkup(<SnowStake snow={snow('station', cm)} units={units} />), { max, step, toUnit } = stakeScale(cm, units, 'ground');
    const numbers = [...html.matchAll(/y="([\d.]+)" data-number="([\d.]+)"/g)].map((m) => [Number(m[1]), Number(m[2])] as const);
    const at = Number(html.match(/class="snow-line" d="[^"]*? ([\d.]+)H/)![1]);
    expect(numbers.length).toBeGreaterThanOrEqual(max / step - 1);
    for (const [foot, value] of numbers) {
      if (value > toUnit(cm)) expect(foot).toBeLessThan(at);
      else expect(foot - 10).toBeGreaterThan(at);
    }
  }
});
it('picks round marks for each unit, with a whole block above the snow', () => {
  expect(stakeScale(127, 'imperial', 'ground')).toMatchObject({ max: 96, step: 12 });
  expect(stakeScale(127, 'metric', 'ground')).toMatchObject({ max: 200, step: 20 });
  expect(stakeScale(6.93, 'imperial', 'storm')).toMatchObject({ max: 12, marks: [2, 4, 6, 8, 10, 12], ticks: [1, 3, 5, 7, 9, 11] });
  expect(stakeScale(6.93, 'metric', 'storm')).toMatchObject({ max: 30, step: 5 });
  for (const type of ['storm', 'ground'] as const) for (const units of ['imperial', 'metric'] as const) for (let cm = 0; cm < 3000; cm += 7) {
    const s = stakeScale(cm, units, type);
    expect(s.max - s.toUnit(cm)).toBeGreaterThanOrEqual(s.step);
    expect(s.max % s.step).toBe(0);
    if (type === 'ground') expect(s.toUnit(cm) / s.max).toBeLessThanOrEqual(0.68);
  }
});
it('keeps labels apart and in bounds', () => {
  const y = spread([100, 101, 102], 20, 0, 110);
  expect(y[1]! - y[0]!).toBeGreaterThanOrEqual(20);
  expect(y[2]).toBeLessThanOrEqual(110);
});
