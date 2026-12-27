import { expect, it } from 'vitest';
import { runStyle } from './runs.ts';

it('uses local run colors, with shapes only in North America', () => {
  expect(runStyle('north_america', 'easy')).toMatchObject({ name: 'green', shape: 'circle' });
  expect(runStyle('europe', 'easy')).toMatchObject({ name: 'blue', shape: null });
  expect(runStyle('japan', 'intermediate').name).toBe('red');
});
