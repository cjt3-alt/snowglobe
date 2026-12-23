import { NO_DATA, STEPS, WINDOWS } from '../../lib/scale.ts';
import { ago } from '../../lib/format.ts';
import { useStore } from '../../store.ts';

export function Legend() {
  const { window: win, units, snow, setUnits } = useStore();
  const unit = units === 'imperial' ? 'inches' : 'cm';
  return (
    <section className="legend" aria-label="Map controls and legend">
      <div className="windows" role="radiogroup" aria-label="Time window">
        {WINDOWS.map((w) => (
          <label key={w.id}>
            <input type="radio" name="window" checked={win === w.id} onChange={() => useStore.setState({ window: w.id })} />
            <span>{w.label}</span>
          </label>
        ))}
      </div>
      <div className="legend-title">
        <h2>{WINDOWS.find((w) => w.id === win)!.long}</h2>
        <button type="button" onClick={() => setUnits(units === 'imperial' ? 'metric' : 'imperial')} aria-label={`Showing ${unit}. Switch to ${units === 'imperial' ? 'cm' : 'inches'}`}>{unit}</button>
      </div>
      <ol>
        {STEPS.map((s) => <li key={s.from}><i style={{ background: s.color }} />{s[units]}</li>)}
        <li><i style={{ boxShadow: `inset 0 0 0 1.5px ${NO_DATA}` }} />No data</li>
      </ol>
      <p>
        Bigger dot, more lifts. Mostly model estimates.{' '}
        <a href="https://open-meteo.com/">Weather data by Open-Meteo.com</a>; stations USDA NRCS SNOTEL.
        {snow && <> Updated {ago(snow.generatedAt)}.</>} Informational only. Not for avalanche or safety decisions.
      </p>
    </section>
  );
}
