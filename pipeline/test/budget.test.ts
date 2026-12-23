import { expect, it } from 'vitest';
import type { ResortIndex } from '@snowglobe/shared';
import { paceMs } from '../sources/openmeteo.ts';
import { LIMITS, State } from '../state.ts';
import { batches, cost, dueWeather } from '../steps/due.ts';

const H = 3_600_000, T0 = Date.parse('2026-12-23T04:07:00Z');
const some = (n: number, tier: 1 | 2 | 3) => Array.from({ length: n }, (_, i) => ({ key: `${tier}/${i}`, tier }) as ResortIndex);

it('refreshes all 3,801 resorts for three days inside the hourly and daily limits', () => {
  // Real tier sizes, real limits, real pacing. Only the network and the files are left out.
  const rs = [...some(622, 1), ...some(1891, 2), ...some(1288, 3)], times = new Map<string, number>(), state = new State(':memory:'), sent: [at: number, n: number][] = [];
  let worst = 0, stopped = 0;
  for (let h = 0; h < 72; h++) {
    let now = T0 + h * H;
    for (const b of batches(dueWeather(rs, times, now), 50)) {
      const n = b.reduce((x, r) => x + cost(r), 0);
      try { state.spend(n, now); } catch { stopped++; break; }
      sent.push([now, n]);
      // A resort is at its oldest just before its new reading lands.
      for (const r of b) { if (r.tier < 3) worst = Math.max(worst, now - (times.get(r.key) ?? now)); times.set(r.key, now); }
      now += paceMs(n);
    }
  }
  for (const l of LIMITS.slice(0, 2)) {
    let sum = 0, from = 0, most = 0;
    for (const [at, n] of sent) { sum += n; while (sent[from]![0] <= at - l.ms) sum -= sent[from++]![1]; most = Math.max(most, sum); }
    expect(most, l.name).toBeLessThanOrEqual(l.max);
  }
  expect(times.size).toBe(3801);
  expect(stopped).toBe(0);
  // The app's late banner starts at 13 hours.
  expect(worst / H).toBeGreaterThan(11.5);
  expect(worst / H).toBeLessThan(13);
});
