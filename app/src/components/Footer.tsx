import { useStore } from '../store.ts';
import { Link } from './Link.tsx';

export function Footer() {
  const { units, setUnits } = useStore();
  return (
    <footer>
      <p>Informational only. Not for avalanche or safety decisions.</p>
      <fieldset>
        <legend className="sr">Units</legend>
        {(['imperial', 'metric'] as const).map((u) => <label key={u}><input type="radio" name="units" checked={units === u} onChange={() => setUnits(u)} /> {u === 'imperial' ? 'Inches and °F' : 'Centimeters and °C'}</label>)}
      </fieldset>
      <p><Link to="/about">About Snowglobe and its data</Link></p>
      <p><a href="https://open-meteo.com/">Weather data by Open-Meteo.com</a>. Resorts and lifts from <a href="https://openskimap.org">OpenSkiMap</a>, <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>. Elevation <a href="https://mapterhorn.com/attribution">© Mapterhorn</a>.</p>
    </footer>
  );
}
