import { readFileSync } from 'node:fs';
import type { ResortIndex } from '@snowglobe/shared';

/**
 * Which resorts the project works on. `focus` off: every resort, as the site has worked since M4.
 * On: only `countries`, without `exclude` (resorts mapped twice), at three heights and four times a day.
 * Everything else is parked: its addresses, saved weather and history stay where they are.
 */
export interface Scope { focus: boolean; countries: string[]; exclude: string[] }
export const loadScope = (): Scope => JSON.parse(readFileSync(new URL('./data/scope.json', import.meta.url), 'utf8'));
export const WORLD: Scope = { focus: false, countries: ['US', 'CA'], exclude: [] };

/** In the countries the rebuild is for, whether or not the switch is on yet. */
export const inScope = (s: Scope, r: Pick<ResortIndex, 'key' | 'country'>) => s.countries.includes(r.country) && !s.exclude.includes(r.key);
export const shown = <T extends Pick<ResortIndex, 'key' | 'country'>>(s: Scope, resorts: T[]): T[] => (s.focus ? resorts.filter((r) => inScope(s, r)) : resorts);
