import type { ResortGeo, Units } from '@snowglobe/shared';
import { runStyle, type RunStyle } from '../../lib/runs.ts';

const LEVELS = ['novice', 'easy', 'intermediate', 'advanced', 'expert', 'freeride', 'extreme', 'other'] as const;

/** Legend and length by difficulty in one. Levels that share a sign locally share a row. */
export function RunKey({ geo, units }: { geo: ResortGeo; units: Units }) {
  const present = new Set<string>(geo.runs.map((r) => r.difficulty ?? 'other')), rows = new Map<string, { style: RunStyle; levels: string[]; km: number }>();
  for (const d of LEVELS) {
    const km = geo.km[d] ?? 0;
    if (!present.has(d) && !km) continue;
    const style = runStyle(geo.convention, d === 'other' ? null : d), id = `${style.name}${style.shape}`, g = rows.get(id) ?? { style, levels: [], km: 0 };
    g.levels.push(d === 'other' ? 'not rated' : d);
    g.km += km;
    rows.set(id, g);
  }
  const most = Math.max(...[...rows.values()].map((r) => r.km), 0.1);
  const len = (km: number) => (units === 'imperial' ? `${(km / 1.609344).toFixed(1)} mi` : `${km.toFixed(1)} km`);
  return (
    <ul className="run-key" aria-label="Run length by difficulty">
      {[...rows].map(([id, { style, levels, km }]) => (
        <li key={id}>
          <Sign {...style} />
          <span>{levels.join(', ').replace(/^./, (c) => c.toUpperCase())}</span>
          <i aria-hidden="true"><b style={{ width: `${(km / most) * 100}%`, background: style.hex }} /></i>
          <span className="len">{km ? len(km) : 'n/a'}</span>
        </li>
      ))}
    </ul>
  );
}
function Sign({ hex, shape, name }: RunStyle) {
  return (
    <svg width="28" height="14" role="img" aria-label={`${name}${shape ? ` ${shape === 'double' ? 'double diamond' : shape}` : ''}`} fill={hex}>
      {shape === 'circle' ? <circle cx="14" cy="7" r="6" /> : shape === 'square' ? <path d="M8 1h12v12H8z" /> : shape === 'diamond' ? <path d="m14 0 7 7-7 7-7-7z" /> : shape === 'double' ? <path d="m7 0 7 7-7 7-7-7zM21 0l7 7-7 7-7-7z" /> : <rect y="4" width="28" height="6" rx="3" />}
    </svg>
  );
}
