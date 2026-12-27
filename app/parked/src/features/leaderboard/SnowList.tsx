import { formatSnowfall } from '@snowglobe/shared';
import { useEffect, useMemo, useRef, useState } from 'react';
import { SourceLabel } from '../../components/SourceLabel.tsx';
import { link } from '../../../../src/lib/base.ts';
import { warm } from '../../../../src/lib/data.ts';
import { openedFromList } from '../../lib/focus.ts';
import { countryName, place } from '../../../../src/lib/format.ts';
import { EVERYWHERE, leaders, type Area } from '../../lib/leaderboard.ts';
import { useMedia } from '../../lib/media.ts';
import { WINDOWS } from '../../lib/scale.ts';
import { openResort } from '../../router.ts';
import { useStore } from '../../store.ts';
import { Windows } from '../globe/Windows.tsx';
import { Sheet } from '../resort/Sheet.tsx';

/** Always open beside the globe on a wide screen. On a small one it opens from the legend, as a sheet. */
export function SnowList() {
  const wide = useMedia('(min-width: 1000px)'), open = useStore((s) => s.listOpen);
  if (wide) return <aside className="list" aria-labelledby="list-title"><List /></aside>;
  return open ? <Sheet labelledBy="list-title"><List sheet /></Sheet> : null;
}
export const closeList = () => {
  if (!useStore.getState().listOpen) return;
  useStore.setState({ listOpen: false, hovered: null });
  requestAnimationFrame(() => document.getElementById('open-list')?.focus());
};

function List({ sheet = false }: { sheet?: boolean }) {
  const { resorts, snow, snowError, window: win, units, area } = useStore();
  const title = useRef<HTMLHeadingElement>(null), last = useRef<string | null>(null);
  useEffect(() => { if (sheet) title.current?.focus({ preventScroll: true }); }, [sheet]);
  useEffect(() => () => { if (last.current) useStore.setState({ hovered: null }); }, []);

  const { rows, read } = useMemo(() => leaders(resorts ?? [], snow?.byKey ?? new Map(), win, area), [resorts, snow, win, area]);
  const when = WINDOWS.find((w) => w.id === win)!.long.replace(/^.*, /, ''), next = win === 'next72';
  const point = (index: number | null, slug: string | null) => { last.current = slug; useStore.setState({ hovered: index }); if (slug) warm(slug); };
  return (
    <>
      {sheet && <button type="button" className="back" onClick={closeList}>Close the list</button>}
      <h2 id="list-title" ref={title} tabIndex={-1}>{next ? 'Most snow on the way' : 'Most new snow'}</h2>
      <p className="where">{(next ? `Forecast, ${when}` : when).replace(/^./, (c) => c.toUpperCase())}</p>
      {sheet && <Windows />}
      {resorts && <AreaPicker />}
      {!snow || !resorts ? <p className="loading">{snowError ? 'Snow data did not load.' : 'Loading snow…'}</p>
        : !rows.length ? <p className="loading">{read ? `No ${next ? 'snow forecast' : 'new snow'} here in the ${when}, at the ${read === 1 ? 'one resort' : `${read} resorts`} with a reading.` : 'No snow readings here yet.'}</p> : (
          <ol className="top" onMouseLeave={() => point(null, null)}>
            {/* Mouse events, not pointer events: the map clears its own highlight on mouseout, which comes after pointerenter. */}
            {rows.map(({ index, resort, reading }) => (
              <li key={resort.key}>
                <a href={link(`/r/${resort.slug}`)} onMouseEnter={() => point(index, resort.slug)} onFocus={(e) => { if (e.currentTarget.matches(':focus-visible')) point(index, resort.slug); }} onBlur={() => point(null, null)}
                  onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); openedFromList(resort.slug); openResort(resort.slug); }}>
                  <strong>{resort.name}</strong><b>{formatSnowfall(reading.value, units)}</b>
                  <span className="where">{place(resort)}</span>
                  <SourceLabel reading={reading} />
                </a>
              </li>
            ))}
          </ol>
        )}
      {sheet && <p className="note"><a href="https://open-meteo.com/">Weather data by Open-Meteo.com</a>; stations USDA NRCS SNOTEL.</p>}
    </>
  );
}

function AreaPicker() {
  const { resorts, area } = useStore();
  const set = (area: Area) => useStore.setState({ area });
  const countries = useMemo(() => [...new Set(resorts!.map((r) => r.country))].flatMap((c) => { const n = countryName(c); return n ? [[c, n] as const] : []; }).sort((a, b) => a[1].localeCompare(b[1])), [resorts]);
  const regions = useMemo(() => (area.country ? [...new Set(resorts!.flatMap((r) => (r.country === area.country && r.region ? [r.region] : [])))].sort((a, b) => a.localeCompare(b)) : []), [resorts, area.country]);
  return (
    <div className="area">
      <select aria-label="Country" value={area.country ?? ''} onChange={(e) => set(e.target.value ? { country: e.target.value, region: null } : EVERYWHERE)}>
        <option value="">Everywhere</option>
        {countries.map(([c, n]) => <option key={c} value={c}>{n}</option>)}
      </select>
      {regions.length > 1 && (
        <select aria-label="Region" value={area.region ?? ''} onChange={(e) => set({ ...area, region: e.target.value || null })}>
          <option value="">All regions</option>
          {regions.map((r) => <option key={r}>{r}</option>)}
        </select>
      )}
    </div>
  );
}
