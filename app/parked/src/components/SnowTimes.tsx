import { cmToIn, formatElevation, formatSnowfall, formatTemp, formatWind, type Block, type ResortDetail, type Units } from '@snowglobe/shared';
import { Fragment, type ReactNode } from 'react';
import { ago } from '../../../src/lib/format.ts';
import { clock, dayName, endOf, nextBlocks, span, startOf, whenSentence } from '../../../src/lib/times.ts';

const HEIGHT = 54;
/** Only the number, because the row names the unit. */
const bare = (text: string) => (/^[−\d]/.test(text) ? text.replace(/[°\s].*$/, '') : 'n/a');
const snow = (cm: number | null, units: Units) => {
  if (cm === null) return 'n/a';
  const v = units === 'imperial' ? cmToIn(cm) : cm;
  return v > 0 && v < 0.5 ? '<1' : String(Math.round(v));
};
const capital = (s: string) => s[0]!.toUpperCase() + s.slice(1);

/** When it snows over the next 48 hours, and how cold and windy it is then. Hatched like every forecast. */
export function SnowTimes({ detail, units, now = Date.now() }: { detail: ResortDetail; units: Units; now?: number }) {
  const { tz, forecast } = detail, imperial = units === 'imperial';
  if (!forecast.blocks) return <p className="note">No forecast by the hour for this resort yet.</p>;
  const shown = nextBlocks(forecast.blocks, now);
  if (!shown.length) return <p className="note">The last forecast by the hour has run out. It was read {ago(forecast.observedAt, now)}.</p>;

  const top = Math.max(imperial ? 7.62 : 8, ...shown.map((b) => b.cm ?? 0));
  const row = (name: string, cell: (b: Block) => ReactNode) => <><p className="row">{name}</p>{shown.map((b) => <Fragment key={b.from}>{cell(b)}</Fragment>)}</>;
  const newDay = (b: Block, i: number) => i === 0 || dayName(startOf(b), tz, now) !== dayName(startOf(shown[i - 1]!), tz, now);
  // A time is written at every second block, where there is room for it: midnight, 8 AM and 4 PM. The last column has no room, so it only gets the line.
  const tick = (b: Block, i: number) => i > 0 && [0, 8, 16].includes(Number(new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', hourCycle: 'h23' }).format(startOf(b) + 1_800_000)));
  return (
    <>
      <p>{whenSentence(shown, tz, units, now)}</p>
      <ol className="sr">
        {shown.map((b) => <li key={b.from}>{capital(span(startOf(b), endOf(b), tz, now))}: snow {formatSnowfall(b.cm, units)}, temperature {formatTemp(b.tempC, units)}, wind {formatWind(b.windKmh, units)}, gusts {formatWind(b.gustKmh, units)}</li>)}
      </ol>
      <div className="times" aria-hidden="true" style={{ ['--n' as string]: shown.length }}>
        {shown.map((b, i) => <span key={b.from} className={newDay(b, i) && i ? 'day tick' : 'day'}>{newDay(b, i) && !(i === 0 && shown[1] && newDay(shown[1], 1)) ? capital(dayName(startOf(b), tz, now, 'short')) : ''}</span>)}
        {row(`Snow, ${imperial ? 'in' : 'cm'}`, (b) => <b>{snow(b.cm, units)}</b>)}
        {shown.map((b) => <span key={b.from} className="bar"><i style={{ height: b.cm ? Math.max(2, (b.cm / top) * HEIGHT) : 0 }} /></span>)}
        {shown.map((b, i) => <span key={b.from} className={i === 0 ? 'hour now' : tick(b, i) ? 'hour tick' : 'hour'}>{i === 0 ? 'Now' : tick(b, i) && i < shown.length - 1 ? clock(startOf(b), tz).replace('midnight', '12 AM') : ''}</span>)}
        {row(`Temperature, °${imperial ? 'F' : 'C'}`, (b) => <span>{bare(formatTemp(b.tempC, units))}</span>)}
        {row(`Wind, ${imperial ? 'mph' : 'km/h'}`, (b) => <span>{bare(formatWind(b.windKmh, units))}</span>)}
        {row(`Strongest gusts, ${imperial ? 'mph' : 'km/h'}`, (b) => <span>{bare(formatWind(b.gustKmh, units))}</span>)}
      </div>
      <p className="source"><b>Modeled</b> · {forecast.sourceName} · {ago(forecast.observedAt, now)}. In blocks of 4 hours, local time, at {formatElevation(forecast.elevationM, units)}.</p>
    </>
  );
}
