import { cmToIn, formatSnowfall, snowBands, type ResortDetail, type Units } from '@snowglobe/shared';

const HEIGHT = 84;
const short = (cm: number | null, units: Units) => {
  if (cm === null) return 'n/a';
  const v = units === 'imperial' ? cmToIn(cm) : cm;
  return v > 0 && v < 0.5 ? '<1' : String(Math.round(v));
};

/** Past 72 hours, then the forecast, on one scale. Past is solid, forecast is hatched, "now" is the line between. */
export function SnowStrip({ detail, units }: { detail: ResortDetail; units: Units }) {
  const { summary, forecast, tz } = detail, b = snowBands(summary);
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const day = (d: string, weekday: 'short' | 'long') => (d === today ? 'Today' : new Intl.DateTimeFormat('en-US', { weekday, timeZone: 'UTC' }).format(new Date(`${d}T12:00:00Z`)));
  const past = [{ label: '72–48', long: '72 to 48 hours ago', cm: b?.to72 ?? null }, { label: '48–24', long: '48 to 24 hours ago', cm: b?.to48 ?? null }, { label: '24–0', long: 'Last 24 hours', cm: b?.last24 ?? null }];
  const next = forecast.days.filter((d) => d.date >= today).map((d) => ({ label: day(d.date, 'short'), long: d.date === today ? 'Rest of today' : day(d.date, 'long'), cm: d.cm }));
  const top = Math.max(units === 'imperial' ? 15 : 20, ...[...past, ...next].map((x) => x.cm ?? 0));
  const bars = (list: typeof past, kind: string) => (
    <ol className={kind}>
      {list.map((x) => (
        <li key={x.long}>
          <span className="sr">{x.long}: {formatSnowfall(x.cm, units)}</span>
          <b aria-hidden="true">{short(x.cm, units)}</b>
          <i aria-hidden="true" style={{ height: x.cm ? Math.max(2, (x.cm / top) * HEIGHT) : 0 }} />
          <span aria-hidden="true">{x.label}</span>
        </li>
      ))}
    </ol>
  );
  return (
    <div className="strip" style={{ gridTemplateColumns: `${past.length * 1.45}fr ${next.length}fr` }}>
      <p>Hours ago</p><p>Forecast</p>
      {bars(past, 'past')}
      {bars(next, 'next')}
      <em>Now</em>
    </div>
  );
}
