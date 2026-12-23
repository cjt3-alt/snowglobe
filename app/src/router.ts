import { useStore } from './store.ts';

const parse = () => /^\/r\/([a-z0-9-]+)\/?$/.exec(location.pathname)?.[1] ?? null;
export function startRouter(): () => void {
  const sync = () => useStore.setState({ slug: parse(), hovered: null });
  sync();
  addEventListener('popstate', sync);
  return () => removeEventListener('popstate', sync);
}
export function openResort(slug: string) {
  if (useStore.getState().slug === slug) return;
  // Moving between resorts replaces the entry, so Back always means "back to the globe".
  if (useStore.getState().slug) history.replaceState(history.state, '', `/r/${slug}`);
  else history.pushState({ fromGlobe: true }, '', `/r/${slug}`);
  useStore.setState({ slug, hovered: null });
}
export function openGlobe() {
  if (!useStore.getState().slug) return;
  if (history.state?.fromGlobe) history.back();
  else { history.pushState(null, '', '/'); useStore.setState({ slug: null }); }
}
