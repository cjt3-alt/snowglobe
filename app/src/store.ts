import type { ResortIndex, SnowSummary, Units } from '@snowglobe/shared';
import { create } from 'zustand';
import { here, storageName } from './lib/base.ts';
import { readFavorites, readHome, readPicks, toggle, writeFavorites, writeHome, writePicks } from './lib/favorites.ts';
import { parse, type Route } from './router.ts';

const saved = (): Units | null => {
  try { const u = localStorage.getItem(storageName('units')); return u === 'imperial' || u === 'metric' ? u : null; } catch { return null; }
};
interface State {
  route: Route;
  moved: boolean; // false on the first page, so opening the site does not pull the focus
  resorts: ResortIndex[] | null; // United States and Canada
  snow: { generatedAt: string; byKey: Map<string, SnowSummary> } | null;
  resortError: boolean;
  units: Units;
  favorites: string[]; // stable keys, "your other mountains"
  home: string | null; // my mountain: one of the favorites, or none
  picks: string[] | null; // stable keys to compare on Choose. Null until changed there: then it is my mountain and the others you keep
  setPicks: (keys: string[]) => void;
  setUnits: (u: Units) => void;
  toggleFavorite: (key: string) => void;
  setHome: (key: string) => void;
}
export const useStore = create<State>((set) => ({
  route: parse(here()), moved: false, resorts: null, snow: null, resortError: false,
  units: saved() ?? (new Intl.Locale(navigator.language).region === 'US' ? 'imperial' : 'metric'),
  setUnits: (units) => { try { localStorage.setItem(storageName('units'), units); } catch { /* private mode */ } set({ units }); },
  favorites: readFavorites(),
  home: readHome(),
  picks: readPicks(),
  setPicks: (picks) => { writePicks(picks); set({ picks }); },
  // My mountain is always one of the kept ones, so the one it replaces stays on the list.
  setHome: (home) => set((s) => {
    const favorites = s.favorites.includes(home) ? s.favorites : [...s.favorites, home];
    writeFavorites(favorites); writeHome(home);
    return { favorites, home };
  }),
  toggleFavorite: (key) => set((s) => { const favorites = toggle(s.favorites, key); writeFavorites(favorites); return { favorites }; }),
}));
