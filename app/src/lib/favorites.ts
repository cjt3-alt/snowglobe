import { storageName } from './base.ts';

/** Favorites live in this browser only, as stable resort keys. Slugs and the data's own ids are not used, so a weekly rebuild cannot lose them. */
const NAME = storageName('favorites'), HOME = storageName('home');
export function parseFavorites(raw: string | null): string[] {
  try {
    const v: unknown = JSON.parse(raw ?? '[]');
    return Array.isArray(v) ? [...new Set(v.filter((k): k is string => typeof k === 'string'))] : [];
  } catch { return []; }
}
export const toggle = (keys: string[], key: string): string[] => (keys.includes(key) ? keys.filter((k) => k !== key) : [...keys, key]);

export const readFavorites = (): string[] => { try { return parseFavorites(localStorage.getItem(NAME)); } catch { return []; } };
export const writeFavorites = (keys: string[]) => { try { localStorage.setItem(NAME, JSON.stringify(keys)); } catch { /* private mode: kept until the page closes */ } };
/** My mountain: the one favorite the app opens on. Also a stable key. */
export const readHome = (): string | null => { try { return localStorage.getItem(HOME); } catch { return null; } };
export const writeHome = (key: string | null) => { try { if (key === null) localStorage.removeItem(HOME); else localStorage.setItem(HOME, key); } catch { /* private mode */ } };
/** The mountains side by side on Choose, once they were changed there. */
const PICKS = storageName('choose');
export const readPicks = (): string[] | null => { try { const raw = localStorage.getItem(PICKS); return raw === null ? null : parseFavorites(raw); } catch { return null; } };
export const writePicks = (keys: string[]) => { try { localStorage.setItem(PICKS, JSON.stringify(keys)); } catch { /* private mode */ } };
/** Another tab changed them. */
export function onFavoritesChanged(then: (now: { favorites: string[]; home: string | null }) => void): () => void {
  const f = (e: StorageEvent) => { if (e.key === NAME || e.key === HOME || e.key === null) then({ favorites: readFavorites(), home: readHome() }); };
  addEventListener('storage', f);
  return () => removeEventListener('storage', f);
}

/** What search lists before anything is typed: favorites in the order they were added, then the most new snow. A favorite no longer in the data is skipped, not forgotten. */
export function suggestions(keys: string[], resorts: { key: string }[], newSnow: (key: string) => number | null, limit = 8): { favorites: number[]; popular: number[] } {
  const at = new Map(resorts.map((r, i) => [r.key, i])), favorites = keys.flatMap((k) => at.get(k) ?? []), mine = new Set(favorites);
  const popular = resorts.map((r, i) => ({ i, v: newSnow(r.key) ?? 0 })).filter((x) => x.v > 0 && !mine.has(x.i)).sort((a, b) => b.v - a.v).slice(0, limit).map((x) => x.i);
  return { favorites, popular };
}
