import { here, link } from './lib/base.ts';
import { useStore } from './store.ts';

export type Route = { page: 'home' } | { page: 'all' } | { page: 'about' } | { page: 'mountain'; slug: string } | { page: 'compare' } | { page: 'unknown' };
export function parse(path: string): Route {
  const p = path.replace(/\/$/, '') || '/', slug = /^\/r\/([a-z0-9-]+)$/.exec(p)?.[1];
  if (slug) return { page: 'mountain', slug };
  // Shared links to the old compare page. Comparing comes back as the Choose tab (SPEC.md 14).
  if (p.startsWith('/compare/')) return { page: 'compare' };
  return p === '/' ? { page: 'home' } : p === '/all' ? { page: 'all' } : p === '/about' ? { page: 'about' } : { page: 'unknown' };
}
export function startRouter(): () => void {
  const sync = () => useStore.setState({ route: parse(here()), moved: true });
  addEventListener('popstate', sync);
  return () => removeEventListener('popstate', sync);
}
export function go(path: string) {
  if (here() !== path) history.pushState(null, '', link(path));
  useStore.setState({ route: parse(path), moved: true });
  scrollTo(0, 0);
}
