import type { Conditions } from '@snowglobe/shared';
import { expect, it } from 'vitest';
import { snowingAt } from './weather.ts';

const now = Date.parse('2026-12-23T12:00:00Z');
const c = (weatherCode: number | null, observedAt = '2026-12-23T11:00:00Z') => ({ weatherCode, observedAt }) as Conditions;
it('snows only on a fresh snow code', () => {
  expect(snowingAt({ mid: c(73), summit: c(86) }, now)).toBe('both');
  expect(snowingAt({ mid: c(77), summit: null }, now)).toBe('mid');
  expect(snowingAt({ mid: c(3), summit: c(71) }, now)).toBe('summit');
  for (const code of [0, 3, 45, 61, 66, 95, null]) expect(snowingAt({ mid: c(code), summit: null }, now)).toBeNull();
  expect(snowingAt({ mid: c(73, '2026-12-23T05:00:00Z'), summit: null }, now)).toBeNull();
});
