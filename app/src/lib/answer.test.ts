import { expect, it } from 'vitest';
import type { Reading, SnowSummary } from '@snowglobe/shared';
import { leadsWithNews, nextSentence, pastSentence } from './answer.ts';

const r = (value: number | null, kind: Reading['kind'] = 'station'): Reading => ({ value, kind, sourceName: 'x', observedAt: '2026-12-23T04:00:00Z' });
const snow = (new72: number | null, depth: number | null, kind: Reading['kind'] = 'station'): SnowSummary => ({ key: 'k', new24: r(0), new48: r(0), new72: r(new72, kind), next72: r(0), depth: r(depth) });
// Wednesday 23 December 2026 onward.
const next = (...cm: (number | null)[]) => nextSentence(cm.map((c, i) => ({ date: `2026-12-${23 + i}`, cm: c })), '2026-12-23', 'imperial');

it('leads with new snow from 1 inch up, or when there is no depth', () => {
  expect(leadsWithNews(snow(2.54, 127))).toBe(true);
  expect(leadsWithNews(snow(2.5, 127))).toBe(false);
  expect(leadsWithNews(snow(null, 127))).toBe(false);
  expect(leadsWithNews(snow(0, null))).toBe(true);
});
it('says what fell, and says when it is unknown or an estimate', () => {
  expect(pastSentence(snow(40.64, 127), 'imperial')).toBe('16 in of new snow in 3 days.');
  expect(pastSentence(snow(40.64, 127), 'metric')).toBe('41 cm of new snow in 3 days.');
  expect(pastSentence(snow(6.93, null, 'modeled'), 'imperial')).toBe('About 3 in of new snow in 3 days.');
  expect(pastSentence(snow(0.4, 127), 'imperial')).toBe('Under 1 in of new snow in 3 days.');
  expect(pastSentence(snow(0, 127), 'imperial')).toBe('No new snow in 3 days.');
  expect(pastSentence(snow(0, null, 'modeled'), 'imperial')).toBe('Probably no new snow in 3 days.');
  expect(pastSentence(snow(null, 127), 'imperial')).toContain('No reading');
});
it('says when the next snow comes and how much', () => {
  expect(next(0, 0, 3.43, 4.13, 7.42, 0)).toBe('No snow until Friday, then about 6 in by Sunday.');
  expect(next(0.49, 24.98, 29.33, 0, 2.94, 0, 0)).toBe('Little or no snow today, then about 21 in by Friday. More after that.');
  expect(next(0, 0, 5, 0)).toBe('No snow until Friday, then about 2 in that day.');
  expect(next(0, 5, 0)).toBe('No snow today, then about 2 in tomorrow.');
  expect(next(5, 0, 0)).toBe('About 2 in forecast today.');
  expect(next(5, 8, 0)).toBe('About 5 in forecast by tomorrow.');
  expect(next(1.1, 0)).toBe('Under 1 in forecast today.');
  expect(next(0, 0, 0)).toBe('No snow forecast through Friday.');
  expect(next(0, 0.4, 0)).toBe('Little or no snow forecast through Friday.');
});
it('never speaks past an unknown day, and skips days that are over', () => {
  expect(next(0, 0, null, 30)).toBe('No snow forecast through tomorrow.');
  expect(next(null, 30)).toBe('No forecast right now.');
  expect(nextSentence([{ date: '2026-12-22', cm: 30 }, { date: '2026-12-23', cm: 0 }], '2026-12-23', 'imperial')).toBe('No snow forecast today.');
});
