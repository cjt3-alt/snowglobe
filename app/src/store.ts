import type { ResortIndex, SnowSummary, Units } from '@snowglobe/shared';
import { create } from 'zustand';
import { readFavorites, toggle, writeFavorites } from './lib/favorites.ts';
import type { SnowWindow } from './lib/scale.ts';

const saved = (): Units | null => {
  try { const u = localStorage.getItem('units'); return u === 'imperial' || u === 'metric' ? u : null; } catch { return null; }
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
  favorites: string[]; // stable keys
  setUnits: (u: Units) => void;
  toggleFavorite: (key: string) => void;
}
export const useStore = create<State>((set) => ({
  resorts: null, snow: null, resortError: false, snowError: false, window: 'new72', hovered: null, slug: null,
  units: saved() ?? (new Intl.Locale(navigator.language).region === 'US' ? 'imperial' : 'metric'),
  setUnits: (units) => { try { localStorage.setItem('units', units); } catch { /* private mode */ } set({ units }); },
  favorites: readFavorites(),
  // Starts from what is saved now, in case another tab changed it.
  toggleFavorite: (key) => set((s) => { const favorites = toggle(s.favorites, key); writeFavorites(favorites); return { favorites }; }),
}));
