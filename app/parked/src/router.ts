import type { ResortIndex } from '@snowglobe/shared';
import { here, link } from '../../src/lib/base.ts';
import { warm } from '../../src/lib/data.ts';
import { useStore } from './store.ts';

const parse = () => /^\/r\/([a-z0-9-]+)\/?$/.exec(here())?.[1] ?? null;
const comparing = (): [string, string | null] | null => { const m = /^\/compare\/([a-z0-9-]+)(?:\/([a-z0-9-]+))?\/?$/.exec(here()); return m ? [m[1]!, m[2] ?? null] : null; };
export function startRouter(): () => void {
  // The about and compare pages lie over the map, so whatever was open underneath stays as it was.
  const sync = () => useStore.setState(/^\/about\/?$/.test(here()) ? { about: true, compare: null, hovered: null }
    : comparing() ? { about: false, compare: comparing(), hovered: null } : { about: false, compare: null, slug: parse(), hovered: null });
  sync();
  addEventListener('popstate', sync);
  return () => removeEventListener('popstate', sync);
}
export function openResort(slug: string) {
  if (useStore.getState().slug === slug) return;
  // Moving between resorts replaces the entry, so Back always means "back to the globe".
  if (useStore.getState().slug) history.replaceState(history.state, '', link(`/r/${slug}`));
  else history.pushState({ fromGlobe: true }, '', link(`/r/${slug}`));
  useStore.setState({ slug, hovered: null });
}
/** Only a fresh visit to the front page opens my mountain. A link to another page, a reload of the globe, and Back all stay where they are. */
export function startsAtHome(): boolean {
  const how = (performance.getEntriesByType?.('navigation')[0] as PerformanceNavigationTiming | undefined)?.type;
  return here() === '/' && !!useStore.getState().home && how !== 'reload' && how !== 'back_forward';
}
/** The globe stays underneath as its own history entry, so Back leads to it. */
export function openHome(resorts: ResortIndex[]) {
  const { home, slug, about, compare } = useStore.getState(), r = resorts.find((x) => x.key === home);
  if (r && !slug && !about && !compare && here() === '/') { warm(r.slug); openResort(r.slug); }
}
export function openGlobe() {
  if (!useStore.getState().slug) return;
  if (history.state?.fromGlobe) history.back();
  else { history.pushState(null, '', link('/')); useStore.setState({ slug: null }); }
}
export function openAbout() {
  history.pushState({ fromApp: true }, '', link('/about'));
  useStore.setState({ about: true, hovered: null });
}
/** Opens the compare page, or changes who is on it. */
export function compareWith(a: string, b: string | null) {
  const to = `/compare/${a}${b ? `/${b}` : ''}`;
  if (useStore.getState().compare) history.replaceState(history.state, '', link(to));
  else history.pushState({ fromApp: true }, '', link(to));
  useStore.setState({ compare: [a, b], hovered: null });
}
export function leaveCompareFor(slug: string) {
  history.replaceState(null, '', link(`/r/${slug}`));
  useStore.setState({ compare: null, slug });
}
export function closePage() {
  if (history.state?.fromApp) history.back();
  else { history.pushState(null, '', link('/')); useStore.setState({ about: false, compare: null, slug: null }); }
}
