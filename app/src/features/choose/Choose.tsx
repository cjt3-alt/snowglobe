import type { ResortIndex } from '@snowglobe/shared';
import { useEffect, useMemo, useRef, useState } from 'react';
import { dayWord, MOST, ranked, roughly, tripOf, valueOf, type By, type Side } from '../../lib/choose.ts';
import { loadDetail, STALE_MS } from '../../lib/data.ts';
import { localDate } from '../../lib/format.ts';
import { nameOf } from '../../lib/region.ts';
import { when, windOf } from '../../lib/today.ts';
import { useFiles, useNow } from '../../lib/use.ts';
import { go } from '../../router.ts';
import { useStore } from '../../store.ts';
import { Add } from './Add.tsx';
import { Most } from './Most.tsx';
import { SideBySide } from './SideBySide.tsx';

const SORT: Record<By, string> = { ahead: 'Snow on the way', new: 'New snow, last 3 days', wind: 'Least wind', cold: 'Coldest', season: 'Snow this season' };

/** Where to ski: up to five mountains side by side for the days you pick, then the most snow anywhere. */
export function Choose({ slugs }: { slugs: string[] }) {
  const { resorts, snow, units, home, favorites, picks, setPicks } = useStore(), now = useNow(), title = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (useStore.getState().moved) title.current?.focus({ preventScroll: true }); }, []);
  // A shared link shows its own mountains and leaves yours alone until you change something.
  const linked = useMemo(() => [...new Set(slugs)].flatMap((s) => resorts!.find((r) => r.slug === s) ?? []).slice(0, MOST), [slugs, resorts]);
  const mine = useMemo(() => {
    const keys = picks ?? [...new Set([...(home ? [home] : []), ...favorites])];
    return keys.flatMap((k) => resorts!.find((r) => r.key === k) ?? []).slice(0, MOST);
  }, [picks, home, favorites, resorts]);
  const chosen = slugs.length ? linked : mine;
  const change = (next: ResortIndex[]) => { setPicks(next.map((r) => r.key)); if (slugs.length) go('/choose', { stay: true }); };

  const details = useFiles(loadDetail, chosen.map((r) => r.slug)), known = details.find((d) => d);
  const tz = known?.tz ?? Intl.DateTimeFormat().resolvedOptions().timeZone, today = localDate(tz, new Date(now));
  const days = (known?.forecast.days ?? []).map((d) => d.date).filter((d) => d >= today);
  // After 4 pm the lifts are closing, so the next day to ski is tomorrow.
  const late = Number(new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', hourCycle: 'h23' }).format(now)) >= 16;
  const [from, setFrom] = useState(''), [until, setUntil] = useState(''), [by, setBy] = useState<By>('ahead');
  const first = days.includes(from) ? from : (days[late ? 1 : 0] ?? days[0] ?? today), last = days.includes(until) && until >= first ? until : first;

  const sides: Side[] = chosen.map((resort, i) => { const detail = details[i]; return { resort, detail, summary: detail?.summary ?? snow?.byKey.get(resort.key) ?? null, trip: detail ? tripOf(detail, first, last, now) : null }; });
  // Files from before this page have no wind or temperature for each day. Then those are not offered.
  const offered = (Object.keys(SORT) as By[]).filter((k) => (k !== 'wind' && k !== 'cold') || sides.some((s) => valueOf(s, k) !== null)), sort = offered.includes(by) ? by : 'ahead';
  const order = ranked(sides, sort), old = snow && now - Date.parse(snow.generatedAt) > STALE_MS;
  const option = (d: string) => { const w = dayWord(d, today); return <option key={d} value={d}>{w[0]!.toUpperCase() + w.slice(1)}</option>; };

  return (
    <main className="choose">
      <h1 ref={title} tabIndex={-1}>Where to ski</h1>
      {old && <p className="notice" role="status">These numbers are old. They were last updated {when(snow.generatedAt, tz, now)}.</p>}
      {slugs.length > linked.length && <p className="notice" role="status">{linked.length ? 'Some of the mountains in this link are not on Snowglobe.' : 'The mountains in this link are not on Snowglobe, which covers the United States and Canada for now.'}</p>}
      {days.length > 0 && (
        <div className="trip">
          <div><label htmlFor="from">First day</label><select id="from" value={first} onChange={(e) => { setFrom(e.target.value); if (last < e.target.value || last === first) setUntil(e.target.value); }}>{days.map(option)}</select></div>
          <div><label htmlFor="until">Last day</label><select id="until" value={last} onChange={(e) => { setFrom(first); setUntil(e.target.value); }}>{days.filter((d) => d >= first).map(option)}</select></div>
          {chosen.length > 1 && <div className="by"><label htmlFor="by">Put first</label><select id="by" value={sort} onChange={(e) => setBy(e.target.value as By)}>{offered.map((k) => <option key={k} value={k}>{SORT[k]}</option>)}</select></div>}
        </div>
      )}
      {chosen.length > 1 && <p className="verdict" aria-live="polite">{verdict(order, sort, dayWord(first, today), dayWord(last, today), units)}</p>}
      {chosen.length > 0 && <SideBySide sides={order} by={sort} first={first} last={last} now={now} units={units} remove={(r) => change(chosen.filter((x) => x !== r))} />}
      {chosen.length < 2 && <p className="lead">{chosen.length ? `Add one to four more mountains to compare with ${nameOf(chosen[0]!)}.` : 'Add two to five mountains to compare them. Or start from the ones with the most snow, below.'}</p>}
      {chosen.length < MOST ? <Add taken={chosen} add={(r) => change([...chosen, r])} /> : <p>Five is the most that fit side by side. Take one off to add another.</p>}
      <Most chosen={chosen} add={(r) => change([...chosen, r])} now={now} />
    </main>
  );
}

/** The comparison in one sentence, made only from the numbers below it. */
function verdict(order: Side[], by: By, first: string, last: string, units: 'imperial' | 'metric'): string {
  if (order.some((s) => s.detail === undefined)) return 'Loading…';
  const top = order[0]!, v = valueOf(top, by), name = nameOf(top.resort), missing = order.filter((s) => valueOf(s, by) === null).length;
  const by_ = last === 'today' ? 'tonight' : `${last} night`, days = first === last ? first : `from ${first} to ${last}`;
  if (v === null) return 'None of them has a reading for this right now.';
  const tail = missing ? ` ${missing === 1 ? 'One has' : `${missing} have`} no reading.` : '';
  // Two that round to the same number are a tie, and no winner is named.
  const same = (a: number, b: number) => (by === 'wind' ? windOf(a, units) === windOf(b, units) : by === 'cold' ? Math.round(units === 'imperial' ? a * 1.8 : a) === Math.round(units === 'imperial' ? b * 1.8 : b) : roughly(a, 'station', units) === roughly(b, 'station', units));
  const ties = order.filter((s) => { const x = valueOf(s, by); return x !== null && same(x, v); }).length;
  if ((by === 'ahead' || by === 'new' || by === 'season') && v === 0) return `${by === 'ahead' ? `No snow is forecast at any of them by ${by_}.` : by === 'new' ? 'None of them has new snow from the last 3 days.' : 'None of them has had snow since November 1.'}${tail}`;
  const who = ties > 1 ? `${ties === order.length ? 'All of them' : `${ties} of them`} come out the same` : null;
  if (by === 'ahead') return `${who ? `${who}: ${roughly(v, 'modeled', units)} by ${by_}.` : `${name} should get the most snow by ${by_}: ${roughly(v, 'modeled', units)}.`}${tail}`;
  if (by === 'new') return `${who ? `${who}: ${roughly(v, top.summary!.new72.kind, units)} in the last 3 days.` : `${name} has the most new snow from the last 3 days: ${roughly(v, top.summary!.new72.kind, units)}.`}${tail}`;
  if (by === 'season') return `${who ? `${who}: ${roughly(v, top.summary!.season!.kind, units)} since November 1.` : `${name} has had the most snow since November 1: ${roughly(v, top.summary!.season!.kind, units)}.`}${tail}`;
  if (by === 'wind') return `${who ? `${who}: gusts up to ${windOf(v, units)} ${days}.` : `${name} should be the least windy ${days}: gusts up to ${windOf(v, units)}.`}${tail}`;
  return `${who ? `${who} for cold ${days}.` : `${name} should stay the coldest ${days}.`}${tail}`;
}
