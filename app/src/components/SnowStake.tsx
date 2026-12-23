import { formatDepth, formatSnowfall, snowBands, type SnowSummary, type Units } from '@snowglobe/shared';
import { useId } from 'react';
import { spread, stakeScale } from '../lib/stake.ts';

const W = 352, H = 250, BASE = 226, TOP = 14, POLE = 66, SNOW_L = 84, SNOW_R = 190;
const BANDS = [
  { key: 'last24', label: 'Last 24 h', fill: '#3F8FD2' },
  { key: 'to48', label: '24 to 48 h', fill: '#86BBE2' },
  { key: 'to72', label: '48 to 72 h', fill: '#BAD7EC' },
] as const;

/**
 * A marked pole with the snow piled against it.
 * With a real depth, new snow sits on top of the old. Without one, the pile starts at the old surface and says so.
 */
export function SnowStake({ snow, units }: { snow: SnowSummary; units: Units }) {
  const id = useId(), bands = snowBands(snow);
  const depth = snow.depth.value, known = depth !== null, soft = snow.new72.kind === 'modeled';
  const total = bands ? bands.last24 + bands.to48 + bands.to72 : 0;
  // New snow is stacked inside the depth only when one source measured both. Otherwise it stands beside the stake.
  const inside = known && bands !== null && snow.depth.kind === snow.new72.kind && total <= depth, beside = known && !inside && bands !== null;
  const { max, ticks, toUnit } = stakeScale(Math.max(depth ?? 0, total), units), unit = units === 'imperial' ? 'in' : 'cm';
  const y = (cm: number) => BASE - (toUnit(cm) / max) * (BASE - TOP);

  let top = inside ? depth : total;
  const layers = bands ? BANDS.map((b) => { const cm = bands[b.key], hi = top; top -= cm; return { ...b, cm, y0: y(hi), y1: y(Math.max(0, top)) }; }) : [];
  const drawn = layers.filter((l) => l.y1 - l.y0 > 0.5);
  const left = beside ? 146 : SNOW_L, labelY = spread(layers.map((l) => (l.y0 + l.y1) / 2), 21, TOP + 8, BASE - (known ? 8 : 16));
  const edge = (yy: number, x0: number, x1: number) => `M${x0} ${yy + 3}q${(x1 - x0) / 4} -6 ${(x1 - x0) / 2} -3t${(x1 - x0) / 2} 2`;
  const block = (y0: number, y1: number, x0: number, x1: number) => `${edge(y0, x0, x1)}V${y1 + 2}H${x0}Z`;

  const depthText = known ? `${snow.depth.kind === 'reported' ? 'Base depth' : 'Snow depth'} ${formatDepth(depth, units, snow.depth.kind === 'modeled')}, ${snow.depth.kind}. ` : 'No reliable snow depth here. ';
  const newText = `${snow.new72.value === null ? 'No reading of new snow' : `${formatSnowfall(snow.new72.value, units)} of new snow`} in the last 72 hours${snow.new72.value === null ? '' : `, ${snow.new72.kind}`}.`;

  return (
    <svg className="stake" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={depthText + newText}>
      <defs>
        <clipPath id={`${id}c`}><rect x="0" y="0" width={W} height={BASE} /></clipPath>
        <pattern id={`${id}h`} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0v7" stroke="#A9BFCE" strokeWidth="2" /></pattern>
      </defs>
      <g clipPath={`url(#${id}c)`}>
        <g className="settle">
          {known && <path d={block(y(depth), BASE, 40, beside ? 130 : SNOW_R)} fill="#DDE9F0" stroke="#A9BFCE" />}
          {drawn.map((l) => <path key={l.key} d={block(l.y0, l.y1, left, SNOW_R)} fill={l.fill} />)}
          {drawn[0] && <path d={edge(drawn[0].y0, left, SNOW_R)} fill="none" stroke={soft ? '#24403A' : '#12222B'} strokeWidth={soft ? 1.3 : 1.8} strokeDasharray={soft ? '4 4' : undefined} />}
        </g>
      </g>
      <rect x={POLE - 7} y={TOP - 8} width="14" height={BASE - TOP + 8} rx="2" fill="#F6F9FA" stroke="#24403A" strokeWidth="1.5" />
      {ticks.map((t) => {
        const yy = BASE - (t / max) * (BASE - TOP);
        return <g key={t}><path d={`M${POLE - 7} ${yy}h14`} stroke="#24403A" strokeWidth="1.5" /><text x={POLE - 14} y={yy + 4.5} textAnchor="end">{t}</text></g>;
      })}
      <text x={POLE + 14} y={TOP + 2} className="faint">{unit}</text>
      {!known && <rect x="24" y={BASE} width={SNOW_R - 24} height="13" fill={`url(#${id}h)`} />}
      <path d={`M24 ${BASE}H${SNOW_R + 6}`} stroke="#24403A" strokeWidth="1.5" strokeDasharray={known ? undefined : '5 4'} />
      {!known && <text x={SNOW_R + 12} y={BASE + 14} className="faint">Old snow, depth unknown</text>}
      {layers.map((l, i) => {
        const at = (l.y0 + l.y1) / 2, shown = l.y1 - l.y0 > 0.5;
        return (
          <g key={l.key}>
            {shown && <path d={`M${SNOW_R + 2} ${at}L${SNOW_R + 12} ${labelY[i]}`} stroke="#6F8592" />}
            <text x={SNOW_R + 16} y={labelY[i]! + 5}><tspan className="strong">{formatSnowfall(l.cm, units)}</tspan><tspan className="faint" dx="6">{l.label}</tspan></text>
          </g>
        );
      })}
    </svg>
  );
}
