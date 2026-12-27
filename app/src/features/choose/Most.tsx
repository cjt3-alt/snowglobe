import { formatDepth, formatSnowfall, type ResortIndex } from '@snowglobe/shared';
import { useMemo, useState } from 'react';
import { Link } from '../../components/Link.tsx';
import { Mark } from '../../components/Mark.tsx';
import { kmBetween, MOST, mostSnow, type Area, type Measure } from '../../lib/choose.ts';
import { ago, place } from '../../lib/format.ts';
import { nameOf, REGIONS, type Region } from '../../lib/region.ts';
import { dayTitle } from '../../lib/today.ts';
import { useStore } from '../../store.ts';

const MEASURES: Record<Measure, { name: string; empty: string }> = {
  new72: { name: 'New in the last 3 days', empty: 'No mountain here has new snow from the last 3 days.' },
  next72: { name: 'Coming in the next 3 days', empty: 'No snow is forecast here for the next 3 days.' },
  season: { name: 'Since November 1', empty: 'There is no season total here. The season is counted from November 1 to June.' },
  depth: { name: 'On the ground, sensors only', empty: 'No mountain here has a snow sensor nearby.' },
};
const STEP = 10, SMALL = 4, NEAR = [{ id: 'near', km: 160.9, mi: 100 }, { id: 'far', km: 321.9, mi: 200 }];

/** The most snow anywhere, for planning a trip. Solid bars were measured and cut bars are modeled, as everywhere. */
export function Most({ chosen, add, now }: { chosen: ResortIndex[]; add: (r: ResortIndex) => void; now: number }) {
  const { resorts, snow, units, home } = useStore(), mine = resorts!.find((r) => r.key === home) ?? null;
  const [measure, setMeasure] = useState<Measure>('new72'), [where, setWhere] = useState('all'), [small, setSmall] = useState(false), [shown, setShown] = useState(STEP);
  const near = NEAR.find((n) => n.id === where), area: Area = near && mine ? { near: mine, km: near.km } : near ? 'all' : (where as Region | 'all');
  const list = useMemo(() => (snow ? mostSnow(resorts!, snow.byKey, { measure, area, minLifts: small ? 0 : SMALL }) : []), [resorts, snow, measure, where, mine, small]);
  const top = list[0]?.reading.value ?? 1, kinds = new Set(list.slice(0, shown).map((x) => x.reading.kind)), set = <T,>(f: (v: T) => void) => (v: T) => { f(v); setShown(STEP); };
  const setM = set(setMeasure), setW = set(setWhere), setS = set(setSmall);
  return (
    <section className="most">
      <h2>The most snow</h2>
      <div className="trip">
        <div><label htmlFor="measure">Snow</label><select id="measure" value={measure} onChange={(e) => setM(e.target.value as Measure)}>{(Object.keys(MEASURES) as Measure[]).map((k) => <option key={k} value={k}>{MEASURES[k].name}</option>)}</select></div>
        <div><label htmlFor="area">Where</label><select id="area" value={where} onChange={(e) => setW(e.target.value)}>
          <option value="all">United States and Canada</option>
          {mine && NEAR.map((n) => <option key={n.id} value={n.id}>Within {units === 'imperial' ? `${n.mi} miles` : `${Math.round(n.km / 10) * 10} km`} of {nameOf(mine)}</option>)}
          {(Object.keys(REGIONS) as Region[]).map((k) => <option key={k} value={k}>{REGIONS[k].name}</option>)}
        </select></div>
        <label className="check"><input type="checkbox" checked={small} onChange={(e) => setS(e.target.checked)} /> Include small hills, under {SMALL} lifts</label>
      </div>
      {!snow ? <p>Loading snow…</p> : !list.length ? <p>{MEASURES[measure].empty}</p> : <>
        {kinds.size > 1 && <p className="source">Solid bars were measured by a station, cut bars are modeled. The two do not compare exactly, and a model can miss a storm.</p>}
        {near && mine && <p className="source">Distances are in a straight line, not by road.</p>}
        <ol className="ranks">{list.slice(0, shown).map(({ resort: r, reading: x }) => {
          const on = chosen.includes(r), name = nameOf(r), km = near && mine && r !== mine ? kmBetween(mine.center, r.center) : null;
          return (
            <li key={r.key}>
              <Link to={r.key === home ? '/' : `/r/${r.slug}`} className="row"><Mark resort={r} size={48} /><span><b>{name}</b><small>{place(r).replace(/, (United States|Canada)$/, '')}{km !== null && `, ${units === 'imperial' ? `${Math.round(km / 1.609344)} miles` : `${Math.round(km)} km`}`}</small></span></Link>
              <div className="amount"><i className={x.kind === 'modeled' ? 'cut' : 'solid'} style={{ width: `${Math.max(2, (x.value! / top) * 100)}%` }} /><p><b>{measure === 'depth' ? formatDepth(x.value, units, false) : formatSnowfall(x.value, units)}</b> <span className="source"><b>{x.kind === 'modeled' ? 'Modeled' : x.kind === 'station' ? 'Station' : 'Reported'}</b>{measure === 'season' ? `, through ${dayTitle(x.observedAt.slice(0, 10))}` : `, ${ago(x.observedAt, now)}`}</span></p></div>
              {on ? <span className="added">Side by side</span> : chosen.length < MOST ? <button type="button" className="text" onClick={() => add(r)} aria-label={`Compare ${name}`}>Compare</button> : <span />}
            </li>
          );
        })}</ol>
        {list.length > shown && <button type="button" className="button" onClick={() => setShown(shown + STEP)}>Show {Math.min(STEP, list.length - shown)} more</button>}
      </>}
    </section>
  );
}
