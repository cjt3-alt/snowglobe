import { formatSnowfall } from '@snowglobe/shared';
import { useCallback, useEffect, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { SourceLabel } from './components/SourceLabel.tsx';
import { About } from './features/about/About.tsx';
import { Compare } from './features/compare/Compare.tsx';
import { Globe } from './features/globe/Globe.tsx';
import { ResortPanel } from './features/resort/ResortPanel.tsx';
import { closeList, SnowList } from './features/leaderboard/SnowList.tsx';
import { Search } from './features/search/Search.tsx';
import { ShakeButton } from './features/shake/ShakeButton.tsx';
import { closePage, openGlobe, openHome, startRouter, startsAtHome } from './router.ts';
import { Legend } from './features/globe/Legend.tsx';
import { link } from '../../src/lib/base.ts';
import { loadResorts, loadSnow, STALE_MS } from '../../src/lib/data.ts';
import { onFavoritesChanged } from '../../src/lib/favorites.ts';
import { place } from '../../src/lib/format.ts';
import { useStore } from './store.ts';

const hasWebGL2 = () => !!document.createElement('canvas').getContext('webgl2');

export function App() {
  const [mapOk, setMapOk] = useState(hasWebGL2), [atHome] = useState(startsAtHome);
  const { snow, snowError, resortError, resorts, slug, about, compare } = useStore(useShallow((s) => ({ snow: s.snow, snowError: s.snowError, resortError: s.resortError, resorts: s.resorts, slug: s.slug, about: s.about, compare: s.compare })));
  const resort = resorts?.find((r) => r.slug === slug) ?? null, unknown = !!slug && !!resorts && !resort;
  useEffect(startRouter, []);
  useEffect(() => onFavoritesChanged((now) => useStore.setState(now)), []);
  useEffect(() => { document.title = about ? 'About | Snowglobe' : compare ? 'Compare | Snowglobe' : resort ? `${resort.name} | Snowglobe` : 'Snowglobe'; }, [resort, about, compare]);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key !== 'Escape') return; if (useStore.getState().about || useStore.getState().compare) closePage(); else if (useStore.getState().slug) openGlobe(); else closeList(); };
    addEventListener('keydown', esc);
    return () => removeEventListener('keydown', esc);
  }, []);
  useEffect(() => {
    loadResorts().then((resorts) => { useStore.setState({ resorts }); if (atHome) openHome(resorts); }, (e) => { console.error(e); useStore.setState({ resortError: true }); });
    const load = () => loadSnow().then((s) => useStore.setState({ snow: s }), (e) => { console.error(e); if (!useStore.getState().snow) useStore.setState({ snowError: true }); });
    void load();
    // A page left open picks up new readings, and shows the banner if none arrive.
    const t = setInterval(load, 30 * 60_000);
    return () => clearInterval(t);
  }, [atHome]);
  const unavailable = useCallback(() => setMapOk(false), []);
  const stale = snow && Date.now() - Date.parse(snow.generatedAt) > STALE_MS;
  return (
    <>
    <main inert={about || !!compare} className={`${mapOk ? '' : 'flat'} ${resort ? 'has-panel' : ''}`}>
      {mapOk ? <Globe onUnavailable={unavailable} /> : <PlainList />}
      <header>
        <h1><a href={link('/')} onClick={(e) => { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); openGlobe(); }}>Snowglobe</a></h1>
        {!resort && <ShakeButton />}
        <Search />
      </header>
      {(resortError || snowError || stale || unknown) && (
        <p className="banner" role="alert">
          {unknown ? 'There is no resort at this address. Search for it instead.' : resortError ? 'The resort list did not load. Reload to try again.' : snowError ? 'Snow data did not load. Resorts are shown without readings.' : `Snow data last updated ${new Date(snow!.generatedAt).toLocaleString()}`}
        </p>
      )}
      {resort ? <ResortPanel resort={resort} /> : atHome && !resorts && !resortError ? null /* my mountain is about to open */ : <><Legend />{mapOk && <SnowList />}</>}
    </main>
    {about && <About />}
    {compare && <Compare slugs={compare} />}
    </>
  );
}

/** Shown when WebGL2 is missing. */
function PlainList() {
  const { resorts, snow, window: win, units } = useStore();
  const rows = (resorts ?? []).flatMap((r) => { const x = snow?.byKey.get(r.key)?.[win]; return x && x.value !== null ? [{ r, x, v: x.value }] : []; })
    .sort((a, b) => b.v - a.v).slice(0, 50);
  return (
    <div className="plain">
      <p>This browser cannot draw the globe, so here are the 50 resorts with the most snow.</p>
      <ol>{rows.map(({ r, x }) => <li key={r.key}><strong>{r.name}</strong>, {place(r)}: {formatSnowfall(x.value, units)} <SourceLabel reading={x} /></li>)}</ol>
    </div>
  );
}
