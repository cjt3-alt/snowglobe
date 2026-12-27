import { useSyncExternalStore } from 'react';

export function useMedia(query: string): boolean {
  return useSyncExternalStore((then) => { const m = matchMedia(query); m.addEventListener('change', then); return () => m.removeEventListener('change', then); }, () => matchMedia(query).matches);
}
