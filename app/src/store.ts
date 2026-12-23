import type { ResortIndex, SnowSummary, Units } from '@snowglobe/shared';
import { create } from 'zustand';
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
  setUnits: (u: Units) => void;
}
export const useStore = create<State>((set) => ({
  resorts: null, snow: null, resortError: false, snowError: false, window: 'new72', hovered: null, slug: null,
  units: saved() ?? (new Intl.Locale(navigator.language).region === 'US' ? 'imperial' : 'metric'),
  setUnits: (units) => { try { localStorage.setItem('units', units); } catch { /* private mode */ } set({ units }); },
}));
