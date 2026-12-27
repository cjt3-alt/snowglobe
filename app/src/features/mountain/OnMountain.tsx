import { formatElevation, formatTemp, type Place, type ResortDetail, type ResortIndex, type Units } from '@snowglobe/shared';
import { hourName, skiDay, when, whole } from '../../lib/today.ts';

const NAME: Record<Place, string> = { summit: 'Top', mid: 'Middle', base: 'Base' };
const wind = (kmh: number | null, units: Units) => (kmh === null ? null : Math.round(units === 'imperial' ? kmh / 1.609344 : kmh));
const degrees = (c: number | null | undefined, units: Units) => (c == null ? 'No reading' : formatTemp(c, units).slice(0, -1));

/** Temperature, wind and snow through the lifts' day. Older files only know one moment, so they show that. */
export function OnMountain({ detail, resort, now, units }: { detail: ResortDetail; resort: ResortIndex; now: number; units: Units }) {
  const { tz } = detail, day = detail.hours && skiDay(detail.hours, tz, now), speed = units === 'imperial' ? 'mph' : 'km/h';
  if (day) return (
    <section className="hours">
      <h2>{day.tomorrow ? 'Tomorrow' : 'Today'} on the mountain</h2>
      <Freezing detail={detail} resort={resort} units={units} />
      <table className="day">
        <thead><tr><th scope="col"><span className="sr">Time</span></th>{day.places.map((p) => <th scope="col" key={p.place}>{NAME[p.place]}<small>{formatElevation(p.elevationM, units)}</small></th>)}<th scope="col">Wind<small>{speed}</small></th><th scope="col">Snow<small>{units === 'imperial' ? 'in' : 'cm'}</small></th></tr></thead>
        <tbody>{day.rows.map((r) => (
          <tr key={r.at} className={r.now ? 'now' : ''}>
            <th scope="row">{hourName(r.at, tz)}{r.now && <small>now</small>}</th>
            {day.places.map((p) => <td key={p.place}>{degrees(r.tempC[p.place], units)}</td>)}
            <td>{wind(r.windKmh, units) ?? 'No reading'}{r.gustKmh !== null && <small>gusts {wind(r.gustKmh, units)}</small>}</td>
            <td>{r.cm === null ? '?' : r.cm > 0 && whole(r.cm, units) === 0 ? '<1' : whole(r.cm, units)}</td>
          </tr>
        ))}</tbody>
      </table>
      <p className="source"><b>Modeled</b> by {detail.hours!.sourceName} {when(detail.forecast.observedAt, tz, now)}. Wind is at the top. Snow is what falls in the 2 hours before, at the middle.</p>
    </section>
  );
  const places = ([['summit', detail.summit], ['mid', detail.mid], ['base', detail.base ?? null]] as const).flatMap(([p, c]) => (c ? [{ p, c }] : []));
  return (
    <section className="hours">
      <h2>On the mountain {when(detail.mid.observedAt, tz, now)}</h2>
      <dl className="moment">{places.map(({ p, c }) => (
        <div key={p}><dt>{NAME[p]}<small>{formatElevation(c.elevationM, units)}</small></dt><dd><b>{degrees(c.tempC, units)}</b><span>{c.windKmh === null ? 'No wind reading' : <>Wind {wind(c.windKmh, units)} {speed},<br />gusts {wind(c.gustKmh, units) ?? 'not known'}</>}</span></dd></div>
      ))}</dl>
      <Freezing detail={detail} resort={resort} units={units} />
      <p className="source"><b>Modeled</b> by {detail.forecast.sourceName}.</p>
    </section>
  );
}

/** Where rain turns to snow, roughly, in words a skier uses. */
function Freezing({ detail, resort, units }: { detail: ResortDetail; resort: ResortIndex; units: Units }) {
  const m = detail.mid.freezingM;
  if (m === null) return null;
  if (m <= resort.minM) return <p>It is below freezing from top to bottom.</p>;
  const rounded = formatElevation(units === 'imperial' ? Math.round(m / 30.48) * 30.48 : Math.round(m / 50) * 50, units);
  return <p>The freezing level is {rounded}, {m >= resort.maxM ? 'above the top lifts' : 'partway up the mountain'}.</p>;
}
