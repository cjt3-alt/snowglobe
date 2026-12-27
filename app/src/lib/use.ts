import { useEffect, useState } from 'react';
import { useStore } from '../store.ts';

/** A resort's own file. Undefined while it loads, null when there is none. Read again when newer snow arrives. */
export function useFile<T>(load: (slug: string) => Promise<T | null>, slug: string): T | null | undefined {
  const [state, setState] = useState<{ slug: string; value: T | null }>(), at = useStore((s) => s.snow?.generatedAt);
  useEffect(() => { let live = true; void load(slug).then((value) => { if (live) setState({ slug, value }); }); return () => { live = false; }; }, [load, slug, at]);
  return state?.slug === slug ? state.value : undefined;
}
/** The time, moving on every minute. */
export function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 60_000); return () => clearInterval(t); }, []);
  return now;
}
