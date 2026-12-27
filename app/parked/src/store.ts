import { storageName } from '../../src/lib/base.ts';
import type { ResortIndex, SnowSummary, Units } from '@snowglobe/shared';
import { create } from 'zustand';
import { readFavorites, readHome, toggle, writeFavorites, writeHome } from '../../src/lib/favorites.ts';
import { EVERYWHERE, type Area } from './lib/leaderboard.ts';
import type { SnowWindow } from './lib/scale.ts';

const saved = (): Units | null => {
  try { const u = localStorage.getItem(storageName('units')); return u === 'imperial' || u === 'metric' ? u : null; } catch { return null; }
};
interface State {
  resorts: ResortIndex[] | null;
  snow: { generatedAt: string; byKey: Map<string, SnowSummary> } | null;
  resortError: boolean;
  snowError: boolean;
  window: SnowWindow;
  units: Units;
  hovered: number | null; // index into resorts
  slug: string | null; // the open resort
  area: Area; // filter on the snow list
  listOpen: boolean; // small screens only: a wide one always shows it
  favorites: string[]; // stable keys
  home: string | null; // my mountain: one of the favorites, or none
  about: boolean; // the about page is open, over the map
  compare: [string, string | null] | null; // slugs on the compare page, also over the map
  shaking: boolean;
  motion: 'off' | 'on' | 'blocked'; // phone shake, off until tapped
  setUnits: (u: Units) => void;
  toggleFavorite: (key: string) => void;
  setHome: (key: string | null) => void;
}
export const useStore = create<State>((set) => ({
  resorts: null, snow: null, resortError: false, snowError: false, window: 'new72', hovered: null, slug: null, area: EVERYWHERE, listOpen: false, about: false, compare: null, shaking: false, motion: 'off',
  units: saved() ?? (new Intl.Locale(navigator.language).region === 'US' ? 'imperial' : 'metric'),
  setUnits: (units) => { try { localStorage.setItem(storageName('units'), units); } catch { /* private mode */ } set({ units }); },
  favorites: readFavorites(),
  home: readHome(),
  setHome: (home) => { writeHome(home); set({ home }); },
  // Starts from what is saved now, in case another tab changed it.
  toggleFavorite: (key) => set((s) => {
    const favorites = toggle(s.favorites, key);
    writeFavorites(favorites);
    // My mountain is always a favorite, so taking the star away clears it.
    const home = favorites.includes(s.home ?? '') ? s.home : null;
    if (home !== s.home) writeHome(home);
    return { favorites, home };
  }),
}));
