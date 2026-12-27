import { AboutLink } from '../../components/AboutLink.tsx';
import { NO_DATA, STEPS, WINDOWS } from '../../lib/scale.ts';
import { ago } from '../../../../src/lib/format.ts';
import { useStore } from '../../store.ts';
import { canMove } from '../shake/shake.ts';
import { MotionButton } from '../shake/ShakeButton.tsx';
import { Windows } from './Windows.tsx';

const moves = canMove();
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
      <div className="phone-actions">
        <button type="button" id="open-list" onClick={() => useStore.setState({ listOpen: true })}>{win === 'next72' ? 'Most snow coming' : 'Most new snow'}</button>
        {moves && <MotionButton />}
      </div>
      <ol>
        {STEPS.map((s) => <li key={s.from}><i style={{ background: s.color }} />{s[units]}</li>)}
        <li><i style={{ boxShadow: `inset 0 0 0 1.5px ${NO_DATA}` }} />No data</li>
      </ol>
      <p>
        <span className="wide">Bigger dot, more lifts. </span>Mostly model estimates.{' '}
        <a href="https://open-meteo.com/">Weather data by Open-Meteo.com</a><span className="wide">; stations USDA NRCS SNOTEL</span>.
        {snow && <> Updated {ago(snow.generatedAt)}.</>} <span className="wide">Informational only. </span>Not for avalanche or safety decisions. <AboutLink>About these numbers</AboutLink>
      </p>
    </section>
  );
}
