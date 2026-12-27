import { here, link } from './lib/base.ts';
import { useStore } from './store.ts';

export type Route = { page: 'home' } | { page: 'all' } | { page: 'about' } | { page: 'mountain'; slug: string } | { page: 'choose'; slugs: string[] } | { page: 'unknown' };
export function parse(path: string): Route {
  const p = path.replace(/\/$/, '') || '/', slug = /^\/r\/([a-z0-9-]+)$/.exec(p)?.[1];
  if (slug) return { page: 'mountain', slug };
  // /compare/a/b is a link to certain mountains side by side. The old compare page had the same address.
  if (p.startsWith('/compare/')) return { page: 'choose', slugs: p.slice(9).split('/') };
  if (p === '/choose') return { page: 'choose', slugs: [] };
  return p === '/' ? { page: 'home' } : p === '/all' ? { page: 'all' } : p === '/about' ? { page: 'about' } : { page: 'unknown' };
}
export function startRouter(): () => void {
  const sync = () => useStore.setState({ route: parse(here()), moved: true });
  addEventListener('popstate', sync);
  return () => removeEventListener('popstate', sync);
}
export function go(path: string, { stay = false } = {}) {
  if (here() !== path) history.pushState(null, '', link(path));
  useStore.setState({ route: parse(path), moved: true });
  if (!stay) scrollTo(0, 0);
}
