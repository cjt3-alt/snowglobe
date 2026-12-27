import { expect, it } from 'vitest';
import { here, link, storageName } from './base.ts';

it('adds and removes the folder the site lives in', () => {
  expect(['/', '/about', '/r/alta-ski-area-us-ut'].map((p) => link(p, '/snowglobe'))).toEqual(['/snowglobe/', '/snowglobe/about', '/snowglobe/r/alta-ski-area-us-ut']);
  expect(['/snowglobe', '/snowglobe/', '/snowglobe/about', '/snowglobes/x'].map((p) => here(p, '/snowglobe'))).toEqual(['/', '/', '/about', '/snowglobes/x']);
  expect([here('/r/x', ''), link('/r/x', '')]).toEqual(['/r/x', '/r/x']);
  expect([storageName('units', '/snowglobe'), storageName('units', '')]).toEqual(['snowglobe:units', 'units']);
});
