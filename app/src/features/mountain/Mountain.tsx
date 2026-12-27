import { formatDepth, formatDistance, formatElevation, formatSnowfall, type ResortIndex, type SnowSummary, type Units } from '@snowglobe/shared';
import { Link } from '../../components/Link.tsx';
import { Mark } from '../../components/Mark.tsx';
import { Source } from '../../components/Source.tsx';
import { loadDetail, loadGeo, STALE_MS } from '../../lib/data.ts';
import { place } from '../../lib/format.ts';
import { nameOf } from '../../lib/region.ts';
import { answer, hourName, newSnow, when } from '../../lib/today.ts';
import { useFile, useNow } from '../../lib/use.ts';
import { useStore } from '../../store.ts';
import { Hero } from './Hero.tsx';
import { OnMountain } from './OnMountain.tsx';
import { Open } from './Open.tsx';
import { SeasonChart } from './SeasonChart.tsx';
import { Week } from './Week.tsx';

/** Everything about one mountain, in the order you need it in the morning. */
export function Mountain({ resort, pinned }: { resort: ResortIndex; pinned: boolean }) {
  const { snow, units, setHome, toggleFavorite, favorites } = useStore(), now = useNow();
  const detail = useFile(loadDetail, resort.slug), geo = useFile(loadGeo, resort.slug), name = nameOf(resort);
  // Without its own file there is no time zone, so times are the reader's.
  const s = detail === undefined ? undefined : (detail?.summary ?? snow?.byKey.get(resort.key) ?? null), tz = detail?.tz ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
  const kept = favorites.includes(resort.key), old = detail && now - Date.parse(detail.generatedAt) > STALE_MS;
  return (
    <main>
      <Hero resort={resort} pinned={pinned}>
        <div className="answer">
          {s && <><p>{answer(s, detail?.forecast.days ?? null, tz, now, units)}</p><p className="source">{!detail ? <>From the <b>{newSnow(s, tz, now).lead?.reading.kind ?? 'modeled'}</b> readings.</> : newSnow(s, tz, now).lead?.reading.kind === 'station' ? <><b>Station</b> for the past, <b>modeled</b> for what’s ahead.</> : <><b>Modeled</b>, past and ahead.</>}</p></>}
        </div>
      </Hero>
      <div className="body">
        <div className="first">
          <p className="place"><b>{detail ? `${new Intl.DateTimeFormat('en-US', { weekday: 'long', timeZone: tz }).format(now)}, ${hourName(Math.floor(now / 3_600_000) * 3_600_000, tz)}` : place(resort)}</b>{detail && <> in {place(resort).replace(/, (United States|Canada)$/, '')}</>}</p>
          {!pinned && <div className="actions">
            <button type="button" className="text" onClick={() => setHome(resort.key)}>Make this my mountain</button>
            <button type="button" className="text" aria-pressed={kept} onClick={() => toggleFavorite(resort.key)}>{kept ? 'Take it off my list' : 'Keep it on my list'}</button>
          </div>}
          {old && <p className="notice" role="status">These numbers are old. They were last updated {when(detail.generatedAt, tz, now)}.</p>}
          {s === undefined ? <p>Loading snow…</p> : s === null ? <p>There is no snow data for {name} right now.</p> : <NewSnowPart s={s} tz={tz} now={now} units={units} name={name} station={detail?.station ?? null} />}
        </div>
        {detail && <Week detail={detail} now={now} units={units} />}
        <Open slug={resort.slug} name={name} site={geo === undefined ? undefined : (geo?.website ?? null)} detail={detail} now={now} />
        {detail && <OnMountain detail={detail} resort={resort} now={now} units={units} />}
        {detail === null && <p>The forecast for {name} did not load. Try again in a few minutes.</p>}
        <SeasonChart slug={resort.slug} units={units} />
        <section className="facts">
          <h2>The mountain</h2>
          <p>{formatElevation(resort.minM, units)} at the bottom and {formatElevation(resort.maxM, units)} at the top, a drop of {formatElevation(resort.maxM - resort.minM, units)}. {resort.lifts} {resort.lifts === 1 ? 'lift' : 'lifts'} on the map.</p>
        </section>
        <Others except={resort.key} />
      </div>
    </main>
  );
}

function NewSnowPart({ s, tz, now, units, name, station }: { s: SnowSummary; tz: string; now: number; units: Units; name: string; station: { distanceKm: number; elevationM: number } | null }) {
  const { lead, rest } = newSnow(s, tz, now), [amount, unit] = lead ? split(formatSnowfall(lead.reading.value, units)) : ['', ''];
  // The source is said once when every line shares it.
  const same = lead && rest.every((r) => r.reading.kind === lead.reading.kind && r.reading.observedAt === lead.reading.observedAt);
  return (
    <>
      {lead ? <div className="huge"><strong className={amount.length > 3 ? 'words' : ''}>{amount}<span> {unit}</span></strong><p><b>new {lead.label}</b><Source reading={lead.reading} tz={tz} now={now} bare /></p></div> : <p>There is no reading of new snow right now.</p>}
      {rest.length > 0 && <ul className="spans">{rest.map((r) => <li key={r.label}><b>{formatSnowfall(r.reading.value, units)}</b> {r.label}{!same && r.reading.value !== null && <> <Source reading={r.reading} tz={tz} now={now} bare /></>}</li>)}</ul>}
      {s.depth.value !== null ? (
        <p className="depth"><b className="figure">{formatDepth(s.depth.value, units, false)}</b> on the ground<span className="source"><b>Station</b>{station && <> at {formatElevation(station.elevationM, units)}, {formatDistance(station.distanceKm, units)} from the resort</>}. Read {when(s.depth.observedAt, tz, now)}.</span></p>
      ) : <p className="depth">No snow depth here. There is no working sensor near {name}, and the weather model is too far off to show.</p>}
    </>
  );
}
const split = (t: string): [string, string] => { const i = t.lastIndexOf(' '); return [t.slice(0, i), t.slice(i + 1)]; };

/** The other mountains you keep, with the newest snow of each. */
function Others({ except }: { except: string }) {
  const { resorts, favorites, home, snow, units } = useStore(), list = [...new Set([...(home ? [home] : []), ...favorites])].filter((k) => k !== except).flatMap((k) => resorts!.find((r) => r.key === k) ?? []);
  if (!list.length) return null;
  return (
    <section className="others">
      <h2>Your other mountains</h2>
      <ul className="rows">{list.map((r) => {
        const x = snow?.byKey.get(r.key)?.new72;
        return <li key={r.key}><Link to={r.key === home ? '/' : `/r/${r.slug}`} className="row"><Mark resort={r} size={60} /><span><b>{nameOf(r)}</b><small>{!x || x.value === null ? 'No reading' : <><b>{formatSnowfall(x.value, units)}</b> in 3 days, {x.kind === 'station' ? 'station' : 'modeled'}, read {Math.max(1, Math.round((Date.now() - Date.parse(x.observedAt)) / 3_600_000))} h ago</>}</small></span></Link></li>;
      })}</ul>
    </section>
  );
}
