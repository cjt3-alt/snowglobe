import { formatSnowfall, type Units } from '@snowglobe/shared';
import { useState, type PointerEvent } from 'react';
import { loadSeason } from '../../lib/data.ts';
import { dayTitle, said, seasonOf } from '../../lib/today.ts';
import { useFile } from '../../lib/use.ts';

/** New snow by day since November 1, over the depth at the sensor where there is one. Solid ink was measured, cut lines are modeled. */
export function SeasonChart({ slug, units }: { slug: string; units: Units }) {
  const file = useFile(loadSeason, slug), [at, setAt] = useState<number | null>(null), s = file ? seasonOf(file) : null;
  if (!s) return null;
  const { days } = s, n = days.length, most = Math.max(10, ...days.map((d) => d.cm ?? 0)), deepest = Math.max(20, ...days.map((d) => d.depthCm ?? 0)), measured = s.kind === 'station';
  const depth = measured && days.some((d) => d.depthCm !== null), day = at === null ? null : days[at];
  // One path per run of known days, so a gap in the sensor stays a gap.
  const runs: number[][] = [];
  days.forEach((d, i) => { if (d.depthCm === null) return; if (i && days[i - 1]!.depthCm !== null) runs.at(-1)!.push(i); else runs.push([i]); });
  const y = (cm: number) => (100 - (cm / deepest) * 100).toFixed(2);
  const point = (e: PointerEvent<HTMLDivElement>) => { const b = e.currentTarget.getBoundingClientRect(); setAt(Math.min(n - 1, Math.max(0, Math.floor(((e.clientX - b.left) / b.width) * n)))); };
  const months = days.flatMap((d, i) => (d.date.endsWith('-01') ? [{ i, name: new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' }).format(new Date(`${d.date}T12:00:00Z`)) }] : [])).filter((m) => m.i < n * 0.93);
  return (
    <section className="season">
      <h2>The season so far</h2>
      <p>{s.total === null ? `${s.missing} of ${n} days have no reading, so there is no total.` : <><b className="figure">{formatSnowfall(s.total, units)}</b> of new snow since November 1.{s.missing > 0 && ` ${s.missing} ${s.missing === 1 ? 'day is' : 'days are'} missing.`}</>}{s.best && ` The biggest day was ${dayTitle(s.best.date)}, with ${said(s.best.cm, units)}.`}</p>
      <div className="chart" onPointerMove={point} onPointerDown={point} onPointerLeave={() => setAt(null)} aria-hidden="true">
        <p className="readout">{day ? <><b>{dayTitle(day.date)}</b> {day.cm === null ? 'no reading' : `${formatSnowfall(day.cm, units)} new`}{depth && `, ${day.depthCm === null ? 'depth not known' : `${formatSnowfall(day.depthCm, units)} on the ground`}`}</> : 'New snow each day'}</p>
        <div className="new"><div className="columns">{days.map((d, i) => <i key={d.date} className={`${measured ? '' : 'cut'} ${i === at ? 'on' : ''} ${d.cm === null ? 'gap' : ''}`} style={{ height: d.cm ? `${Math.max(1.5, (d.cm / most) * 100)}%` : undefined }} />)}</div></div>
        {depth && <><p>On the ground</p><div className="ground">
          <svg viewBox={`0 0 ${n} 100`} preserveAspectRatio="none">{runs.map((r) => { const top = r.map((i) => `${i + 0.5} ${y(days[i]!.depthCm!)}`).join('L'); return <g key={r[0]}><path className="fill" d={`M${r[0]! + 0.5} 100L${top}L${r.at(-1)! + 0.5} 100Z`} /><path className="line" d={`M${top}`} vectorEffect="non-scaling-stroke" /></g>; })}</svg>
          {at !== null && <i className="here" style={{ left: `${((at + 0.5) / n) * 100}%` }} />}
        </div></>}
        <div className="months">{months.map((m) => <span key={m.i} style={{ left: `${(m.i / n) * 100}%` }}>{m.name}</span>)}</div>
      </div>
      <p className="source"><b>{measured ? 'Station' : 'Modeled'}</b>{measured ? `, ${s.sourceName}.` : ` by ${s.sourceName}. No sensor near here has the season, so this is an estimate.`} Finished days, {dayTitle(days[0]!.date)} to {dayTitle(days.at(-1)!.date)}.</p>
    </section>
  );
}
