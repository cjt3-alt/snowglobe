import { formatDepth, formatElevation, formatSnowfall, formatTemp, formatWind, type Reading, type ResortDetail, type ResortGeo, type ResortIndex, type SnowSummary, type Units } from '@snowglobe/shared';
import type { ReactNode } from 'react';
import { Page } from '../../components/Page.tsx';
import { SourceLabel } from '../../components/SourceLabel.tsx';
import { loadDetail, loadGeo } from '../../../../src/lib/data.ts';
import { ago, place } from '../../../../src/lib/format.ts';
import { closePage, compareWith, leaveCompareFor } from '../../router.ts';
import { useStore } from '../../store.ts';
import { useFile } from '../resort/ResortPanel.tsx';
import { Search } from '../search/Search.tsx';

/** Two resorts side by side. It names no winner: the two numbers often come from different kinds of source. */
export function Compare({ slugs: [a, b] }: { slugs: [string, string | null] }) {
  const resorts = useStore((s) => s.resorts);
  const first = resorts?.find((r) => r.slug === a), second = b === a ? undefined : resorts?.find((r) => r.slug === b);
  return (
    <Page title="Compare two resorts" close={closePage} step={`${a} ${second ? b : ''}`}>
      {!resorts ? <p>Loading resorts…</p> : !first ? <p>There is no resort at this address. Go back and search for it instead.</p> : second ? <Pair a={first} b={second} /> : (
        <>
          <p>{b && b !== a ? 'The second resort was not found. ' : ''}Compare <b>{first.name}</b> with:</p>
          <Search id="compare-search" label="Find the second resort" omit={first.slug} onPick={(slug) => compareWith(first.slug, slug)} />
        </>
      )}
    </Page>
  );
}

interface Side { resort: ResortIndex; snow: SnowSummary | null | undefined; detail: ResortDetail | null | undefined; geo: ResortGeo | null | undefined }
function useSide(resort: ResortIndex): Side {
  const detail = useFile<ResortDetail>(loadDetail, resort.slug), geo = useFile<ResortGeo>(loadGeo, resort.slug), all = useStore((s) => s.snow);
  // As in the resort panel: the detail file first, then the globe's reading.
  return { resort, detail, geo, snow: detail === undefined ? undefined : (detail?.summary ?? all?.byKey.get(resort.key) ?? null) };
}

function Row({ title, sides, cell }: { title: string; sides: readonly Side[]; cell: (s: Side) => ReactNode }) {
  return (
    <section>
      <h3>{title}</h3>
      <ul className="pair">{sides.map((s) => <li key={s.resort.key}><span className="sr">{s.resort.name}: </span>{cell(s)}</li>)}</ul>
    </section>
  );
}

function Pair({ a, b }: { a: ResortIndex; b: ResortIndex }) {
  const units = useStore((s) => s.units), sides = [useSide(a), useSide(b)] as const;
  const snow = (title: string, get: (s: SnowSummary) => Reading, show = formatSnowfall, none = 'No reading') => {
    const [x, y] = sides.map((s) => (s.snow ? get(s.snow) : null));
    const mixed = !!x && !!y && x.value !== null && y.value !== null && x.kind !== y.kind;
    return (
      <>
        <Row sides={sides} title={title} cell={(s) => {
          if (s.snow === undefined) return 'Loading…';
          const r = s.snow && get(s.snow);
          return r && r.value !== null ? <><b>{show(r.value, units)}</b><SourceLabel reading={r} station={s.detail?.station} /></> : <span className="none">{none}</span>;
        }} />
        {mixed && <p className="note">One is {KIND[x.kind]} and the other {KIND[y.kind]}, so a difference may come from the method and not the snow.</p>}
      </>
    );
  };
  const now = (title: string, show: (d: ResortDetail, u: Units) => string) => (
    <Row sides={sides} title={title} cell={({ detail: d }) => (d === undefined ? 'Loading…' : d === null ? <span className="none">No reading</span> : <><b>{show(d, units)}</b><span className="source"><b>Modeled</b> · Open-Meteo · {ago(d.mid.observedAt)}</span></>)} />
  );
  const km = (g: ResortGeo) => Object.values(g.km).reduce<number>((n, v) => n + (v ?? 0), 0);
  return (
    <div className="compare">
      <ul className="pair names">
        {sides.map(({ resort: r }) => (
          <li key={r.key}>
            <h2>{r.name}</h2>
            <span className="where">{place(r)}</span>
            <button type="button" className="text" onClick={() => leaveCompareFor(r.slug)}>Open<span className="sr"> {r.name}</span></button>
            <button type="button" className="text" onClick={() => compareWith((r === a ? b : a).slug, null)}>Change<span className="sr"> {r.name}</span></button>
          </li>
        ))}
      </ul>
      {snow('Snow depth', (s) => s.depth, (v, u) => formatDepth(v, u, false), 'No reliable snow depth here')}
      {snow('New snow, last 24 hours', (s) => s.new24)}
      {snow('New snow, last 72 hours', (s) => s.new72)}
      {snow('Forecast snow, next 3 days', (s) => s.next72)}
      {now('Temperature at mid-mountain', (d, u) => formatTemp(d.mid.tempC, u))}
      {now('Wind at mid-mountain', (d, u) => formatWind(d.mid.windKmh, u))}
      <Row sides={sides} title="Summit" cell={({ resort: r }) => <b>{formatElevation(r.maxM, units)}</b>} />
      <Row sides={sides} title="Vertical" cell={({ resort: r }) => <b>{formatElevation(r.maxM - r.minM, units)}</b>} />
      <Row sides={sides} title="Lifts" cell={({ resort: r }) => <b>{r.lifts}</b>} />
      <Row sides={sides} title="Downhill runs, total length" cell={({ geo: g }) => (g === undefined ? 'Loading…' : g && km(g) > 0 ? <b>{units === 'imperial' ? `${Math.round(km(g) / 1.609344)} mi` : `${Math.round(km(g))} km`}</b> : <span className="none">Not mapped</span>)} />
      <p className="note"><a href="https://open-meteo.com/">Weather data by Open-Meteo.com</a>; stations USDA NRCS SNOTEL; runs and lifts from OpenSkiMap. Check each resort’s own report before you travel. Informational only. Not for avalanche or safety decisions.</p>
    </div>
  );
}
const KIND = { reported: 'the resort’s own report', station: 'from a station', modeled: 'modeled' } as const;
