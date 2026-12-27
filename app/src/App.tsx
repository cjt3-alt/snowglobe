import { useEffect } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { Footer } from './components/Footer.tsx';
import { Header } from './components/Header.tsx';
import { About } from './features/about/About.tsx';
import { Choose } from './features/choose/Choose.tsx';
import { Mountain } from './features/mountain/Mountain.tsx';
import { Pick } from './features/pick/Pick.tsx';
import { loadResorts, loadSnow } from './lib/data.ts';
import { onFavoritesChanged } from './lib/favorites.ts';
import { covered, nameOf, parkedAddress } from './lib/region.ts';
import { startRouter } from './router.ts';
import { useStore } from './store.ts';

export function App() {
  const { route, resorts, resortError, home } = useStore(useShallow((s) => ({ route: s.route, resorts: s.resorts, resortError: s.resortError, home: s.home })));
  useEffect(startRouter, []);
  useEffect(() => onFavoritesChanged((now) => useStore.setState(now)), []);
  useEffect(() => {
    loadResorts().then((all) => useStore.setState({ resorts: all.filter(covered) }), (e) => { console.error(e); useStore.setState({ resortError: true }); });
    const load = () => loadSnow().then((snow) => useStore.setState({ snow }), console.error);
    void load();
    // A page left open picks up new readings.
    const t = setInterval(load, 30 * 60_000);
    return () => clearInterval(t);
  }, []);

  const mine = resorts?.find((r) => r.key === home) ?? null, resort = route.page === 'home' ? mine : route.page === 'mountain' ? (resorts?.find((r) => r.slug === route.slug) ?? null) : null;
  useEffect(() => { document.title = route.page === 'about' ? 'About | Snowglobe' : route.page === 'choose' ? 'Choose | Snowglobe' : resort ? `${nameOf(resort)} | Snowglobe` : 'Snowglobe'; }, [route, resort]);

  if (route.page === 'about') return <><Header current={null} find /><About /><Footer /></>;
  if (resortError) return <><Header current={null} /><main className="message"><h1>The list of mountains did not load</h1><p>Check your connection, then <button type="button" className="text" onClick={() => location.reload()}>load the page again</button>.</p></main></>;
  if (!resorts) return <main className="message" aria-busy="true"><p>Loading…</p></main>;
  if (route.page === 'choose') return <><Header current="choose" find /><Choose slugs={route.slugs} /><Footer /></>;
  if (resort) return <><Mountain key={resort.slug} resort={resort} pinned={resort === mine} /><Footer /></>;

  const notice = route.page === 'mountain'
    ? (parkedAddress(route.slug) ? 'That mountain is outside the United States and Canada. Snowglobe covers only those two for now, and the others will come back later.' : 'There is no mountain at this address. Find it by name below.')
    : route.page === 'unknown' ? 'There is no page at this address. You can find a mountain below.'
    : route.page === 'home' && home ? 'The mountain you saved is outside the United States and Canada. It stays saved for when Snowglobe covers it again. Until then, pick another one.' : null;
  return <><Header current={!mine && route.page === 'home' ? 'home' : null} /><Pick first={route.page !== 'all' && !mine} notice={notice} /><Footer /></>;
}
