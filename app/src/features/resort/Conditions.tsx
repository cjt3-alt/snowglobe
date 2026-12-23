import { formatElevation, formatTemp, formatWind, type ResortDetail, type ResortIndex, type Units } from '@snowglobe/shared';
import { snowingAt } from '../../lib/weather.ts';

const SNOWING = { both: 'Snowing on the mountain', mid: 'Snowing at mid-mountain', summit: 'Snowing at the summit' } as const;
/** What shows while the section is folded. It keeps "Snowing" in view, because that is why flakes fall over the map. */
export function ConditionsBrief({ detail, units }: { detail: ResortDetail; units: Units }) {
  const snowing = snowingAt(detail), { summit, mid } = detail, c = summit?.tempC != null ? summit : mid;
  return <>{snowing && <><b className="now">{SNOWING[snowing]}</b> · </>}{c.tempC !== null && <>{formatTemp(c.tempC, units)} at {c === summit ? 'the summit' : 'mid-mountain'} · </>}<b>Modeled</b></>;
}

export function Conditions({ detail, resort, units }: { detail: ResortDetail; resort: ResortIndex; units: Units }) {
  const { mid, summit } = detail, places = [...(summit ? [{ name: 'Summit', c: summit }] : []), { name: 'Mid-mountain', c: mid }];
  const level = mid.freezingM;
  const where = level === null ? 'No reading for the freezing level.'
    : level <= 0 ? 'Freezing level is at or below sea level, so the whole mountain is below freezing.'
    : `Freezing level ${formatElevation(level, units)}, ${level > resort.maxM ? 'above the summit' : level < resort.minM ? 'below the lowest lift' : 'partway up the mountain'}.`;
  return (
    <>
      <table className="conditions">
        <thead><tr><th scope="col"><span className="sr">Place</span></th><th scope="col">Temp</th><th scope="col">Wind</th><th scope="col">Gusts</th></tr></thead>
        <tbody>
          {places.map(({ name, c }) => (
            <tr key={name}><th scope="row">{name}<span className="where">{formatElevation(c.elevationM, units)}</span></th><td>{formatTemp(c.tempC, units)}</td><td>{formatWind(c.windKmh, units)}</td><td>{formatWind(c.gustKmh, units)}</td></tr>
          ))}
        </tbody>
      </table>
      <FreezingBar level={level} resort={resort} units={units} />
      <p>{where}</p>
    </>
  );
}

/** The resort's own elevation range, with everything warmer than freezing shaded. */
function FreezingBar({ level, resort, units }: { level: number | null; resort: ResortIndex; units: Units }) {
  if (level === null) return null;
  const share = Math.max(0, Math.min(1, (level - resort.minM) / (resort.maxM - resort.minM)));
  return (
    <div className="freezing" aria-hidden="true">
      <span>{formatElevation(resort.minM, units)}</span>
      <div><i style={{ width: `${share * 100}%` }} />{share > 0 && share < 1 && <b style={{ left: `${share * 100}%` }} />}</div>
      <span>{formatElevation(resort.maxM, units)}</span>
    </div>
  );
}
