import { formatDepth, formatSnowfall, snowBands, type SnowSummary, type Units } from '@snowglobe/shared';
import { useId } from 'react';
import { spread, stakeScale, type StakeScale } from '../lib/stake.ts';

const W = 352, TOP = 34, FACE = 34, EDGE = 6;
const DAYS = [
  { key: 'last24', label: 'Last 24 h', fill: '#FFFFFF' },
  { key: 'to48', label: '24 to 48 h', fill: '#E4EFF6' },
  { key: 'to72', label: '48 to 72 h', fill: '#CDDFEA' },
] as const;

/**
 * Two stakes, like the real ones.
 * Ground stake: a tall board where the depth is known. The snow in front is cut away, so it can be read down to the ground.
 * Storm table: a short stake on a table that gets wiped clean, where only new snow is known.
 */
export function SnowStake({ snow, units }: { snow: SnowSummary; units: Units }) {
  const id = useId(), url = (s: string) => `url(#${id}${s})`;
  const depth = snow.depth.value, fresh = snow.new72.value, bands = snowBands(snow);
  if (depth === null && fresh === null) return null;

  const ground = depth !== null, top = depth ?? fresh!;
  const soft = (ground ? snow.depth : snow.new72).kind === 'modeled';
  // New snow is layered into the depth only when one source measured both. Otherwise the panel gives it as text.
  const layered = !ground || (bands !== null && snow.depth.kind === snow.new72.kind && bands.last24 + bands.to48 + bands.to72 <= depth);
  const rows = !layered ? [] : bands ? DAYS.map((d) => ({ ...d, cm: bands[d.key] })) : [{ key: 'all', label: 'Last 72 h', fill: '#FFFFFF', cm: fresh! }];

  const H = ground ? 390 : 270, base = ground ? 362 : 204, scale = stakeScale(top, units, ground ? 'ground' : 'storm');
  const y = (cm: number) => base - (scale.toUnit(cm) / scale.max) * (base - TOP);
  const at = y(top), bare = top <= 0;
  // The picture fills the width when there are no side labels.
  const wide = !layered, frame = wide ? W : 196, cx = wide ? 176 : ground ? 78 : 72, end = ground ? frame : 176;
  // Where the snow is cut open. On the ground the cut runs behind the stake; on the table it is beside it.
  const cut = wide ? 118 : ground ? 34 : 116, cutEnd = wide ? 252 : end;

  let left = top;
  const layers = rows.map((r) => { const hi = left; left = Math.max(0, left - r.cm); return { ...r, y0: y(hi), y1: y(left) }; });
  const labelY = spread(layers.map((l) => (l.y0 + l.y1) / 2), 21, TOP, base + 2);

  // The snow line is level across the face of the stake, exactly at the reading. Any unevenness is off to the sides.
  const h = base - at, lump = Math.min(3, h * 0.2), a = cx - FACE / 2 - 3, b = cx + FACE / 2 + EDGE + 3, reach = Math.min(24, h * 0.4);
  const line = ground
    ? `M-4 ${at - lump}C${cut * 0.4} ${at - lump * 1.6} ${cut - 12} ${at - lump} ${cut} ${at}H${cutEnd}${wide ? `C${cutEnd + 14} ${at - lump} ${cutEnd + 60} ${at - lump * 1.8} ${frame + 4} ${at - lump * 0.7}` : ''}`
    : `M20 ${base + 2}C${20 + Math.min(4, h * 0.05)} ${base - h * 0.55} 27 ${at + h * 0.06} ${a} ${at}H${b}C${b + 5} ${at - lump * 0.7} ${cut - 6} ${at - lump * 0.5} ${cut} ${at}H${end}`;
  const topOnly = ground ? line : line.slice(line.indexOf(`${a} ${at}H`)).replace(/^/, 'M');
  // On the table the snow rolls over the rim. On the ground it runs on under the soil, which is drawn over it.
  const floor = ground ? base + 30 : base + 2;
  const body = ground ? `${line}V${floor}H-4Z` : `${line}V${floor}C168 ${base + 7} 154 ${base + 3} 140 ${base + 4}S112 ${base + 8} 96 ${base + 4}S58 ${base + 8} 44 ${base + 4}S16 ${base + 9} 20 ${base + 2}Z`;
  const board = <Board cx={cx} base={base} scale={scale} snowY={at} units={units} buried={ground && !bare} />;

  const depthText = ground ? `${snow.depth.kind === 'reported' ? 'Base depth' : 'Snow depth'} ${formatDepth(depth, units, snow.depth.kind === 'modeled')}, ${snow.depth.kind}. ` : 'No reliable snow depth here. ';
  const newText = `${fresh === null ? 'No reading of new snow' : `${formatSnowfall(fresh, units)} of new snow`} in the last 72 hours${fresh === null ? '' : `, ${snow.new72.kind}`}.`;
  const firs: [number, number, number][] = wide ? [[34, 120, 1], [92, 78, 0.6], [262, 88, 0.6], [312, 128, 1]] : ground ? [[24, 92, 0.6], [134, 122, 1], [178, 84, 0.6]] : [[16, 104, 1], [142, 88, 0.6], [182, 118, 1]];

  return (
    <svg className="stake" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={depthText + newText} data-stake={ground ? 'ground' : 'storm'}>
      <defs>
        <clipPath id={`${id}f`}><rect width={frame} height={H} rx="6" /></clipPath>
        <clipPath id={`${id}b`}><path d={body} /></clipPath>
        <linearGradient id={`${id}s`} x2="0" y2="1"><stop stopColor="#B4CCDA" /><stop offset="1" stopColor="#E6EFF4" /></linearGradient>
        <linearGradient id={`${id}m`} gradientUnits="userSpaceOnUse" x1="0" x2="0" y1={at} y2={Math.max(base, at + 40)}><stop stopColor="#FFFFFF" /><stop offset="1" stopColor="#CFE0EA" /></linearGradient>
        <filter id={`${id}q`} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.5" /></filter>
      </defs>
      <g clipPath={url('f')}>
        <rect width={frame} height={H} fill={url('s')} />
        {firs.map(([x, tall, o]) => <Fir key={x} x={x} foot={ground ? at + 6 : base + 38} tall={tall} opacity={o} />)}
        {ground ? null : <Table base={base} />}
        {(bare || !ground) && board}
        {bare ? null : (
          <g className="settle">
            {soft && <path d={line} fill="none" stroke="#FFFFFF" strokeWidth="6" opacity=".8" filter={url('q')} />}
            <path d={body} fill={url('m')} />
            <g clipPath={url('b')} fill="none" stroke="#A9C6D8" strokeWidth="5" opacity=".5" filter={url('q')}>
              {!ground && <path d={line} transform="translate(-1 3)" stroke="#8FB2C8" strokeDasharray={`${h * 1.05} 999`} strokeWidth="9" />}
              {!ground && h > 40 && [0.42, 0.72].map((f, i) => <path key={f} d={`M${i * 14 - 6} ${at + h * f}q${cx * 0.5} -9 ${cx} 2t60 -3`} />)}
            </g>
            <g clipPath={url('b')}>
              {!ground && <path d={`M${cx - 8} ${at}H${b - 3}l${reach + 3} ${reach}h-26Z`} fill="#6F98B5" opacity=".4" filter={url('q')} />}
              {(ground || layered) && <Pit layers={layers} top={at} from={cut} to={cutEnd} floor={floor + 8} old={ground} rightWall={wide} />}
              {ground && <path d={`M${b - 3} ${at}V${floor}`} stroke="#5C86A2" strokeWidth="12" opacity=".5" filter={url('q')} />}
            </g>
          </g>
        )}
        {ground && !bare && board}
        {!bare && (
          <g className="settle">
            <path className="snow-line" d={soft ? topOnly : line} fill="none" stroke={soft ? '#24403A' : '#5C86A2'} strokeWidth={soft ? 1.2 : 1.6} strokeDasharray={soft ? '4 4' : undefined} />
          </g>
        )}
        {ground && <Soil base={base} width={frame} cx={cx} bare={bare} />}
      </g>
      {layers.map((l, i) => (
        <g key={l.key}>
          {l.cm > 0 && <path d={`M${end + 1} ${(l.y0 + l.y1) / 2}L${frame + 6} ${labelY[i]}`} stroke="#6F8592" />}
          <text x={frame + 9} y={labelY[i]! + 5}><tspan className="strong">{formatSnowfall(l.cm, units)}</tspan><tspan className="faint" dx="6">{l.label}</tspan></text>
        </g>
      ))}
    </svg>
  );
}

/** The painted board: blocks change color at each mark, and each block carries the number of the mark at its top. */
function Board({ cx, base, scale, snowY, units, buried }: { cx: number; base: number; scale: StakeScale; snowY: number; units: Units; buried: boolean }) {
  const x = cx - FACE / 2, { marks, ticks, max, step } = scale, y = (v: number) => base - (v / max) * (base - TOP), tall = y(0) - y(step);
  const dark = (i: number) => (marks.length - i) % 2 === 0;
  const number = (m: number, i: number, foot: number) => <text key={m} x={cx + 2} y={foot} data-number={m} textAnchor="middle" className={`painted ${m > 99 ? 'long' : ''} ${dark(i) ? 'light' : ''}`}>{m}</text>;
  return (
    <g>
      <path d={`M${x + FACE} ${TOP - 18}l${EDGE} 4V${base - 2}l-${EDGE} 2Z`} fill="#13251F" />
      <rect x={x} y={TOP - 18} width={FACE} height="18" fill="#24403A" />
      <text x={cx} y={TOP - 5} textAnchor="middle" className="painted light">{units === 'imperial' ? 'in' : 'cm'}</text>
      {marks.map((m, i) => <rect key={m} className="mark" data-mark={m} x={x} y={y(m)} width={FACE} height={tall} fill={dark(i) ? '#24403A' : '#F6F9FA'} />)}
      {ticks.map((t) => <path key={t} d={`M${x} ${y(t)}h${max > 99 ? 3 : 5}`} stroke={dark(Math.floor(t / step)) ? '#F6F9FA' : '#24403A'} />)}
      {marks.map((m, i) => {
        const usual = y(m) + Math.min(15, tall / 2 + 4.5);
        // A number is painted whole, and on the same side of the snow line as its mark. If that leaves no room, it is left off.
        if (!buried) return usual > snowY ? null : number(m, i, usual);
        const foot = y(m) < snowY ? Math.min(usual, snowY - 3) : usual;
        return foot - 10 < y(m) ? null : number(m, i, foot);
      })}
      {buried && <rect x={x} y={snowY} width={FACE + EDGE} height={base - snowY} fill="#7FA9C4" opacity=".34" />}
      {buried && <rect x={x} y={snowY} width={FACE + EDGE} height={Math.min(3, base - snowY)} fill="#FFFFFF" />}
      <path d={`M${x} ${base}V${TOP - 18}H${x + FACE}V${base}`} fill="none" stroke="#24403A" />
    </g>
  );
}

/** The cut side of the snow, like the wall of a snow pit. Newest on top and brightest. */
function Pit({ layers, top, from, to, floor, old, rightWall }: { top: number; rightWall: boolean; layers: { key: string; fill: string; y0: number; y1: number }[]; from: number; to: number; floor: number; old: boolean }) {
  const under = layers.at(-1)?.y1 ?? top, fill = old ? '#BDD3E0' : layers.at(-1)!.fill;
  const wall = (x: number, d: 1 | -1) => <path d={`M${x} ${top}l${2 * d} 14l${-2 * d} 16l${d} 20l${-d} 400h${-6 * d}V${top}Z`} fill="#8FB2C8" opacity=".55" />;
  return (
    <g>
      <rect x={from} y={under} width={to - from} height={Math.max(0, floor - under)} fill={fill} />
      {layers.map((l) => <rect key={l.key} x={from} y={l.y0} width={to - from} height={l.y1 - l.y0} fill={l.fill} />)}
      {layers.map((l, i) => ((i < layers.length - 1 || old) && l.y1 - l.y0 > 0.5 ? <path key={l.key} d={`M${from} ${l.y1}q${(to - from) / 4} -1.6 ${(to - from) / 2} 0t${(to - from) / 2} 0`} fill="none" stroke="#6C97B4" /> : null))}
      {wall(from, 1)}
      {rightWall && wall(to, -1)}
    </g>
  );
}

function Table({ base }: { base: number }) {
  const H = 270;
  return (
    <g>
      <path d={`M0 ${base + 36}Q60 ${base + 28} 200 ${base + 34}V${H}H0Z`} fill="#F6F9FA" />
      <path d="M118 40V204M168 40V204" stroke="#4A5F58" strokeWidth="5" />
      <rect x="97" y="16" width="93" height="28" rx="2" fill="#24403A" />
      <text x="143.500" y="34.500" textAnchor="middle" className="light">Last 72 hours</text>
      <ellipse cx="98" cy={base + 50} rx="84" ry="7" fill="#A9BFCE" opacity=".6" />
      <path d={`M30 ${base + 10}V${base + 50}M166 ${base + 10}V${base + 50}`} stroke="#5E7680" strokeWidth="7" />
      <path d={`M46 ${base + 10}V${base + 42}M150 ${base + 10}V${base + 42}`} stroke="#8DA2AD" strokeWidth="5" />
      <path d={`M20 ${base - 7}H176L184 ${base + 3}H12Z`} fill="#FFFFFF" stroke="#A9BFCE" />
      <rect x="12" y={base + 3} width="172" height="10" rx="1" fill="#C9D9E3" stroke="#8DA9BA" />
    </g>
  );
}

function Soil({ base, width, cx, bare }: { base: number; width: number; cx: number; bare: boolean }) {
  return (
    <g>
      <path d={`M0 ${base}H${width}v40H0Z`} fill="#7F8F88" />
      <path d={`M0 ${base}H${width}`} stroke="#4A5F58" strokeWidth="2" />
      <path d={`M${cx - 40} ${base + 12}h7M${cx + 6} ${base + 16}h9M${cx + 52} ${base + 9}h6M${cx + 96} ${base + 15}h8`} stroke="#5F726B" strokeWidth="3" strokeLinecap="round" />
      {bare && [cx - 34, cx + 40, cx + 72, cx + 118].map((x) => <path key={x} d={`M${x} ${base}l-4 -8M${x} ${base}v-11M${x} ${base}l5 -7`} stroke="#5F726B" strokeWidth="1.5" strokeLinecap="round" />)}
    </g>
  );
}

/** A plain fir: drooping tiers of branches, each carrying snow. */
function Fir({ x, foot, tall, opacity }: { x: number; foot: number; tall: number; opacity: number }) {
  const tiers = [0, 1, 2, 3, 4].map((i) => ({ top: tall * (0.13 * i), low: tall * (0.27 + 0.155 * i), w: tall * (0.09 + 0.055 * i) }));
  return (
    <g transform={`translate(${x} ${foot - tall})`} opacity={opacity}>
      <rect x={-tall * 0.025} y={tall * 0.8} width={tall * 0.05} height={tall * 0.2} fill="#7E97A6" />
      {[...tiers].reverse().map(({ top, low, w }) => (
        <g key={top}>
          <path d={`M0 ${top}Q${w * 0.35} ${low - 5} ${w} ${low}Q${w * 0.6} ${low + 1} ${w * 0.45} ${low - 2}Q0 ${low + 5} ${-w * 0.45} ${low - 2}Q${-w * 0.6} ${low + 1} ${-w} ${low}Q${-w * 0.35} ${low - 5} 0 ${top}Z`} fill="#8FA9B9" />
          <path d={`M0 ${top}Q${-w * 0.35} ${low - 5} ${-w} ${low}Q${-w * 0.5} ${low - 2} ${-w * 0.3} ${low - 7}Q${-w * 0.1} ${low - 4} ${w * 0.12} ${low - 9}Q${w * 0.2} ${low - 11} 0 ${top}Z`} fill="#F6F9FA" />
        </g>
      ))}
    </g>
  );
}
