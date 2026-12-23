import { NO_DATA, STEPS, WINDOWS } from '../../lib/scale.ts';
import { ago } from '../../lib/format.ts';
import { useStore } from '../../store.ts';
import { Windows } from './Windows.tsx';

export function Legend() {
  const { window: win, units, snow, setUnits } = useStore();
  const unit = units === 'imperial' ? 'inches' : 'cm';
  return (
    <section className="legend" aria-label="Map controls and legend">
      <Windows />
      <div className="legend-title">
        <h2>{WINDOWS.find((w) => w.id === win)!.long}</h2>
        <button type="button" onClick={() => setUnits(units === 'imperial' ? 'metric' : 'imperial')} aria-label={`Showing ${unit}. Switch to ${units === 'imperial' ? 'cm' : 'inches'}`}>{unit}</button>
      </div>
      <button type="button" id="open-list" onClick={() => useStore.setState({ listOpen: true })}>{win === 'next72' ? 'Most snow on the way' : 'Most new snow'}: see the list</button>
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
