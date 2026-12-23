import { formatDepth, formatDistance, formatElevation, formatSnowfall, type ResortDetail, type ResortGeo, type ResortIndex } from '@snowglobe/shared';
import { useEffect, useRef, useState } from 'react';
import { AboutLink } from '../../components/AboutLink.tsx';
import { SnowStake } from '../../components/SnowStake.tsx';
import { SnowStrip } from '../../components/SnowStrip.tsx';
import { SourceLabel } from '../../components/SourceLabel.tsx';
import { loadDetail, loadGeo } from '../../lib/data.ts';
import { returnFocus } from '../../lib/focus.ts';
import { ago, place } from '../../lib/format.ts';
import { compareWith, openGlobe } from '../../router.ts';
import { useStore } from '../../store.ts';
import { Conditions } from './Conditions.tsx';
import { FavoriteButton } from './FavoriteButton.tsx';
import { RunKey } from './RunKey.tsx';
import { Sheet } from './Sheet.tsx';

export function useFile<T>(load: (slug: string) => Promise<T | null>, slug: string): T | null | undefined {
  const [state, setState] = useState<{ slug: string; value: T | null }>();
  useEffect(() => { let live = true; void load(slug).then((value) => { if (live) setState({ slug, value }); }); return () => { live = false; }; }, [load, slug]);
  return state?.slug === slug ? state.value : undefined;
}

export function ResortPanel({ resort }: { resort: ResortIndex }) {
  const { snow, units } = useStore();
  const geo = useFile<ResortGeo>(loadGeo, resort.slug), detail = useFile<ResortDetail>(loadDetail, resort.slug);
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => { title.current?.focus({ preventScroll: true }); }, [resort.slug]);
  useEffect(() => returnFocus, []);

  // The detail file may be newer than the globe's. Fall back to the globe's reading if it is missing.
  const s = detail === undefined ? undefined : (detail?.summary ?? snow?.byKey.get(resort.key) ?? null);
  const depth = s?.depth.value ?? null;
  return (
    <Sheet labelledBy="resort-name">
      <button type="button" className="back" onClick={openGlobe}>Back to the globe</button>
      <FavoriteButton resortKey={resort.key} />
      <h2 id="resort-name" ref={title} tabIndex={-1}>{resort.name}</h2>
      <p className="where">{place(resort)}{detail && <> · <LocalTime tz={detail.tz} /></>} · <button type="button" className="text" onClick={() => compareWith(resort.slug, null)}>Compare</button></p>

      {s === undefined ? <p className="loading">Loading snow…</p> : s === null || (s.new72.value === null && depth === null) ? <p className="loading">No snow reading for this resort yet</p> : (
        <section aria-label="Snow">
          <div className="hero">
            {depth !== null ? (
              <><strong>{formatDepth(depth, units, s.depth.kind === 'modeled')}</strong><span>{s.depth.kind === 'reported' ? 'Base depth' : 'Snow depth'}<SourceLabel reading={s.depth} /></span></>
            ) : (
              <><strong>{formatSnowfall(s.new72.value, units)}</strong><span>New snow, last 72 hours<SourceLabel reading={s.new72} /></span></>
            )}
          </div>
          <SnowStake key={resort.slug} snow={s} units={units} />
          {depth !== null && <p><b>{formatSnowfall(s.new72.value, units)}</b> of new snow in the last 72 hours <SourceLabel reading={s.new72} /></p>}
          <p className="note">
            {depth === null && 'No sensor near this resort, so there is no reliable snow depth. '}
            {s.new72.kind === 'modeled' ? 'New snow is a model estimate, and it can miss a lot.' : s.new72.kind === 'station' ? (s.new72.note?.includes('Snow water rose') ? 'The sensor shows more water but no more depth, so some snow probably fell and settled.' : 'New snow is estimated from the sensor’s depth. Settling makes it run low.') : null}
          </p>
        </section>
      )}

      {detail && (
        <>
          <h3>Past 3 days and next 7</h3>
          <SnowStrip detail={detail} units={units} />
          <p className="source">{detail.summary.new72.kind === 'modeled' ? <><b>Modeled</b> past and forecast</> : <><b>{detail.summary.new72.kind === 'station' ? 'Station' : 'Reported'}</b> past, <b>Modeled</b> forecast</>}, in {units === 'imperial' ? 'inches' : 'cm'}. <a href="https://open-meteo.com/">Weather data by Open-Meteo.com</a></p>
          <h3>On the mountain now</h3>
          <Conditions detail={detail} resort={resort} units={units} />
          <p className="source"><b>Modeled</b> · Open-Meteo · {ago(detail.mid.observedAt)}</p>
        </>
      )}
      {detail === null && <p className="note">The forecast and conditions for this resort are not available right now.</p>}

      <h3>The mountain</h3>
      <dl className="facts">
        <div><dt>Summit</dt><dd>{formatElevation(resort.maxM, units)}</dd></div>
        <div><dt>Lowest point</dt><dd>{formatElevation(resort.minM, units)}</dd></div>
        <div><dt>Vertical</dt><dd>{formatElevation(resort.maxM - resort.minM, units)}</dd></div>
        <div><dt>Lifts</dt><dd>{resort.lifts}</dd></div>
      </dl>
      {geo && geo.runs.length > 0 && <RunKey geo={geo} units={units} />}
      {geo && geo.runs.length === 0 && <p className="note">No downhill runs are mapped here yet.</p>}
      {geo === null && <p className="note">The runs and lifts did not load.</p>}

      <h3>Before you go</h3>
      <p>Check the resort’s own report before you travel.{geo?.website && <> <a href={geo.website} target="_blank" rel="noopener noreferrer">{new URL(geo.website).hostname.replace(/^www\./, '')}</a></>}</p>
      <p className="note">Informational only. Not for avalanche or safety decisions.</p>

      <h3>Sources</h3>
      <ul className="sources">
        {detail?.station && s && s.depth.kind === 'station' && <li><b>{detail.station.name} station</b>, {formatElevation(detail.station.elevationM, units)}, {formatDistance(detail.station.distanceKm, units)} away. USDA NRCS SNOTEL, read {ago(s.depth.observedAt)}.</li>}
        {detail && <li><b><a href="https://open-meteo.com/">Open-Meteo</a></b> weather model, for {formatElevation(detail.forecast.elevationM, units)}. Read {ago(detail.forecast.observedAt)}.</li>}
        <li><b>OpenSkiMap</b> runs, lifts and elevations, from OpenStreetMap and Skimap.org.</li>
        <li><AboutLink>What Reported, Station and Modeled mean</AboutLink></li>
      </ul>
    </Sheet>
  );
}

function LocalTime({ tz }: { tz: string }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 15_000); return () => clearInterval(t); }, []);
  return <>{new Intl.DateTimeFormat(undefined, { weekday: 'short', hour: 'numeric', minute: '2-digit', timeZone: tz }).format(now)} there</>;
}
