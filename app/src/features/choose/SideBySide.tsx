import { formatDepth, formatElevation, formatSnowfall, formatTemp, openToday, type ResortIndex, type Units } from '@snowglobe/shared';
import type { CSSProperties, ReactNode } from 'react';
import { Link } from '../../components/Link.tsx';
import { Source } from '../../components/Source.tsx';
import { link } from '../../lib/base.ts';
import { valueOf, type By, type Side } from '../../lib/choose.ts';
import { localDate, place } from '../../lib/format.ts';
import { nameOf, regionOf, REGIONS } from '../../lib/region.ts';
import { dayTitle, when, whole, windOf } from '../../lib/today.ts';
import { useStore } from '../../store.ts';

const short = (date: string) => new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: 'UTC' }).format(new Date(`${date}T12:00:00Z`));

/** One band per mountain, all drawn to the same scale, so the bars can be compared by eye. */
export function SideBySide({ sides, by, first, last, now, units, remove }: { sides: Side[]; by: By; first: string; last: string; now: number; units: Units; remove: (r: ResortIndex) => void }) {
  const home = useStore((s) => s.home), most = Math.max(12, ...sides.flatMap((s) => s.detail?.forecast.days.map((d) => d.cm ?? 0) ?? []));
  return <ol className="sides">{sides.map((s) => <Row key={s.resort.key} {...{ s, by, first, last, now, units, most }} to={s.resort.key === home ? '/' : `/r/${s.resort.slug}`} remove={() => remove(s.resort)} />)}</ol>;
}

function Row({ s, by, first, last, now, units, most, to, remove }: { s: Side; by: By; first: string; last: string; now: number; units: Units; most: number; to: string; remove: () => void }) {
  const { resort, detail, summary, trip } = s, name = nameOf(resort), tz = detail?.tz ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
  const today = localDate(tz, new Date(now)), days = detail?.forecast.days.filter((d) => d.date >= today) ?? [], report = detail ? openToday(detail.open, now, tz) : null;
  const night = last === today ? 'tonight' : `${short(last)} night`, span = first === last ? (first === today ? 'today' : short(first)) : `${first === today ? 'today' : short(first)} to ${short(last)}`;
  const season = summary?.season, dry = <>No reading</>;
  const facts: { id: By | 'depth' | 'open'; label: string; value: ReactNode; source?: ReactNode }[] = [
    { id: 'ahead', label: `on the way by ${night}`, value: trip?.cm == null ? dry : formatSnowfall(trip.cm, units) },
    { id: 'new', label: 'new in the last 3 days', value: summary?.new72.value == null ? dry : formatSnowfall(summary.new72.value, units), source: summary?.new72.value != null && <Source reading={summary.new72} tz={tz} now={now} bare /> },
    ...(trip?.gustKmh != null ? [{ id: 'wind' as const, label: `strongest gust, ${span}`, value: windOf(trip.gustKmh, units) }] : []),
    ...(trip?.highC != null ? [{ id: 'cold' as const, label: `warmest hour, ${span}`, value: formatTemp(trip.highC, units) }] : []),
    { id: 'season', label: 'since November 1', value: season?.value == null ? dry : formatSnowfall(season.value, units), source: season?.value != null && <><b>{season.kind === 'station' ? 'Station' : 'Modeled'}</b>, through {dayTitle(season.observedAt.slice(0, 10))}</> },
    ...(summary?.depth.value != null ? [{ id: 'depth' as const, label: 'on the ground', value: formatDepth(summary.depth.value, units, false), source: <Source reading={summary.depth} tz={tz} now={now} bare /> }] : []),
    ...(report ? [{ id: 'open' as const, label: 'open today', value: report.lifts.total === null ? `${report.lifts.open} lifts` : `${report.lifts.open} of ${report.lifts.total} lifts`, source: <><b>Reported</b> by {report.sourceName}, read {when(report.readAt, tz, now)}{report.lifts.total === null && '. Its list is not complete'}</> }] : []),
  ];
  const lead = facts.find((f) => f.id === by) ?? { id: by, label: by === 'wind' ? `strongest gust, ${span}` : `warmest hour, ${span}`, value: dry, source: undefined }, rest = facts.filter((f) => f.id !== lead.id);
  const words = valueOf(s, by) === null;
  return (
    <li className="side" style={{ '--sky': REGIONS[regionOf(resort)].sky } as CSSProperties}>
      <div className="band">
        <h2><Link to={to}>{name}</Link></h2>
        <p>{place(resort).replace(/, (United States|Canada)$/, '')}</p>
        <img src={link(`/data/print/${resort.slug}-wide.webp`)} width={1800} height={984} alt="" loading="lazy" onError={(e) => { e.currentTarget.hidden = true; }} />
        <button type="button" className="text" onClick={remove} aria-label={`Take ${name} off`}>Take off</button>
      </div>
      <div className="lead-fact"><p><strong className={words ? 'words' : ''}>{lead.value}</strong> {lead.label}</p>{lead.source && <p className="source">{lead.source}</p>}</div>
      {detail === undefined ? <p className="ahead">Loading the forecast…</p> : detail === null ? <p className="ahead">The forecast did not load. Try again in a few minutes.</p> : (
        <div className="ahead">
          <ol className="bars" aria-label={`Snow forecast for ${name}, by day`}>{days.map((d) => {
            const n = d.cm === null ? null : whole(d.cm, units), on = d.date >= first && d.date <= last;
            return (
              <li key={d.date} className={on ? 'on' : ''}>
                <b>{n === null ? '?' : n === 0 && d.cm! > 0 ? <><span className="sr">under </span><span aria-hidden="true">&lt;</span>1</> : n}</b>
                <i className={d.cm ? 'cut' : 'none'} style={{ height: `${d.cm ? Math.max(4, (d.cm / most) * 100) : 0}%` }} />
                <span>{d.date === today ? 'Today' : short(d.date)}</span>
              </li>
            );
          })}</ol>
          <p className="source"><b>Modeled</b> by {detail.forecast.sourceName} {when(detail.forecast.observedAt, tz, now)}, in {units === 'imperial' ? 'inches' : 'centimeters'} a day at {formatElevation(detail.forecast.elevationM, units)}.</p>
        </div>
      )}
      <ul className="facts-list">{rest.map((f) => <li key={f.id}><p><strong>{f.value}</strong> {f.label}</p>{f.source && <p className="source">{f.source}</p>}</li>)}</ul>
    </li>
  );
}
