import type { ResortDetail, Units } from '@snowglobe/shared';
import { formatElevation, formatSnowfall } from '@snowglobe/shared';
import { localDate } from '../../lib/format.ts';
import { when, whole } from '../../lib/today.ts';

/** The next days as cut bars: the texture means forecast. Solid ink is kept for snow that was measured. */
export function Week({ detail, now, units }: { detail: ResortDetail; now: number; units: Units }) {
  const f = detail.forecast, today = localDate(detail.tz, new Date(now)), days = f.days.filter((d) => d.date >= today);
  if (!days.length) return null;
  const known = days.filter((d) => d.cm !== null), total = known.reduce((n, d) => n + d.cm!, 0), most = Math.max(12, ...known.map((d) => d.cm!));
  const name = (date: string, weekday: 'short' | 'long') => new Intl.DateTimeFormat('en-US', { weekday, timeZone: 'UTC' }).format(new Date(`${date}T12:00:00Z`));
  return (
    <section>
      <h2>Snow on the way, in {units === 'imperial' ? 'inches' : 'centimeters'}</h2>
      <p>{known.length < days.length ? 'Part of the forecast is missing, so there is no total.' : total === 0 ? `None by ${name(days.at(-1)!.date, 'long')} night` : `${formatSnowfall(total, units).replace(/^u/, 'U')} by ${name(days.at(-1)!.date, 'long')} night`}</p>
      <ol className="bars">
        {days.map((d) => {
          const n = d.cm === null ? null : whole(d.cm, units);
          return (
            <li key={d.date}>
              <b>{n === null ? '?' : n === 0 && d.cm! > 0 ? <><span className="sr">under </span><span aria-hidden="true">&lt;</span>1</> : n}</b>
              <i className={d.cm ? 'cut' : 'none'} style={{ height: `${d.cm ? Math.max(4, (d.cm / most) * 100) : 0}%` }} />
              <span className={d.date === today ? 'today' : ''}>{d.date === today ? 'Today' : name(d.date, 'short')}</span>
            </li>
          );
        })}
      </ol>
      <p className="source"><b>Modeled</b> by {f.sourceName} {when(f.observedAt, detail.tz, now)}, at {formatElevation(f.elevationM, units)}. Days further out are less certain.</p>
    </section>
  );
}
