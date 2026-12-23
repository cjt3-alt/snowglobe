import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import type { Reading, SnowSummary } from '@snowglobe/shared';
import { spread, stakeScale } from '../lib/stake.ts';
import { SnowStake } from './SnowStake.tsx';

const r = (value: number | null, kind: Reading['kind']): Reading => ({ value, kind, sourceName: 'x', observedAt: '2026-12-23T04:00:00Z' });
const snow = (kind: Reading['kind'], depth: number | null, depthKind = kind): SnowSummary => ({ key: 'k', new24: r(20.32, kind), new48: r(40.64, kind), new72: r(40.64, kind), next72: r(0, 'modeled'), depth: r(depth, depthKind) });
const draw = (s: SnowSummary) => renderToStaticMarkup(<SnowStake snow={s} units="imperial" />);

it('describes a sensor depth in words', () => expect(draw(snow('station', 127))).toContain('aria-label="Snow depth 50 in, station. 16 in of new snow in the last 72 hours, station."'));
it('says so when there is no reliable depth, and draws no depth', () => {
  const html = draw(snow('modeled', null));
  expect(html).toContain('No reliable snow depth here.');
  expect(html).toContain('Old snow, depth unknown');
  expect(html).not.toContain('#DDE9F0');
});
it('puts new snow beside the stake when it comes from another source', () => {
  expect(draw(snow('modeled', 127, 'station'))).toContain('M146 ');
  expect(draw(snow('station', 127))).not.toContain('M146 ');
});
it('picks a round scale above the snow, in the chosen unit', () => {
  expect(stakeScale(127, 'imperial')).toMatchObject({ max: 60, ticks: [0, 12, 24, 36, 48, 60] });
  expect(stakeScale(127, 'metric').max).toBe(150);
  expect(stakeScale(0, 'imperial').max).toBe(12);
  expect(stakeScale(2000, 'metric').max).toBe(2000);
});
it('keeps labels apart and in bounds', () => {
  const y = spread([100, 101, 102], 20, 0, 110);
  expect(y[1]! - y[0]!).toBeGreaterThanOrEqual(20);
  expect(y[2]).toBeLessThanOrEqual(110);
});
