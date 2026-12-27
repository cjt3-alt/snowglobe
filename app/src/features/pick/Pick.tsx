import type { ResortIndex } from '@snowglobe/shared';
import { useMemo, useState, type FormEvent } from 'react';
import { Link } from '../../components/Link.tsx';
import { Mark } from '../../components/Mark.tsx';
import { place } from '../../lib/format.ts';
import { nameOf, regionOf, REGIONS, type Region } from '../../lib/region.ts';
import { createSearch } from '../../lib/search.ts';
import { MAJORS } from '../../marks/majors.ts';
import { go } from '../../router.ts';
import { useStore } from '../../store.ts';

const ORDER = Object.keys(MAJORS);
/** The first visit, and the list of every mountain. On a first visit, picking one makes it yours. */
export function Pick({ first, notice }: { first: boolean; notice: string | null }) {
  const { resorts, setHome } = useStore(), [query, setQuery] = useState(''), [state, setState] = useState('');
  const all = resorts!, find = useMemo(() => { let made: ReturnType<typeof createSearch> | null = null; return (q: string) => (made ??= createSearch(all))(q, 12).map((i) => all[i]!); }, [all]);
  const states = useMemo(() => {
    const by = new Map<string, number>();
    for (const r of all) if (r.region) by.set(`${r.country}:${r.region}`, (by.get(`${r.country}:${r.region}`) ?? 0) + 1);
    return [...by].map(([id, n]) => ({ id, country: id.slice(0, 2), name: id.slice(3), n })).sort((a, b) => a.name.localeCompare(b.name));
  }, [all]);
  const majors = useMemo(() => { const at = new Map(all.map((r) => [r.slug, r])); return ORDER.flatMap((s) => at.get(s) ?? []); }, [all]);

  const pick = (r: ResortIndex) => { if (first) { setHome(r.key); go('/'); } else go(`/r/${r.slug}`); };
  const typed = query.trim() !== '', hits = typed ? find(query) : [];
  const listed = state ? all.filter((r) => `${r.country}:${r.region}` === state).sort((a, b) => nameOf(a).localeCompare(nameOf(b))) : [];
  const row = (r: ResortIndex, where: boolean) => (
    <li key={r.key}><Link to={`/r/${r.slug}`} className="row" onClick={(e) => { if (first && !e.metaKey && !e.ctrlKey && !e.shiftKey) { e.preventDefault(); pick(r); } }}>
      <Mark resort={r} size={48} /><span><b>{nameOf(r)}</b><small>{where ? place(r) : `${r.lifts} ${r.lifts === 1 ? 'lift' : 'lifts'}`}</small></span>
    </Link></li>
  );
  return (
    <main className="pick">
      <h1>{first ? 'Which mountain is yours?' : 'All mountains'}</h1>
      {notice && <p className="notice" role="status">{notice}</p>}
      {first && <p className="lead">Snowglobe opens on it every time, with its new snow, forecast and season. You can change it later.</p>}
      <div className="ways">
        <form role="search" onSubmit={(e: FormEvent) => { e.preventDefault(); if (hits[0]) pick(hits[0]); }}>
          <label htmlFor="find">Search by name</label>
          <input id="find" type="search" autoComplete="off" spellCheck={false} value={query} onChange={(e) => { setQuery(e.target.value); setState(''); }} />
        </form>
        <div>
          <label htmlFor="state">Or choose a state or province</label>
          <select id="state" value={state} onChange={(e) => { setState(e.target.value); setQuery(''); }}>
            <option value="">All of them</option>
            {[['US', 'United States'], ['CA', 'Canada']].map(([c, label]) => <optgroup key={c} label={label!}>{states.filter((s) => s.country === c).map((s) => <option key={s.id} value={s.id}>{s.name} ({s.n})</option>)}</optgroup>)}
          </select>
        </div>
      </div>
      {typed ? (
        <section aria-live="polite">{hits.length ? <ul className="rows">{hits.map((r) => row(r, true))}</ul> : <p>No mountain in the United States or Canada matches “{query.trim()}”. Check the spelling, or choose its state.</p>}</section>
      ) : state ? (
        <section><h2>{state.slice(3)}</h2><ul className="rows">{listed.map((r) => row(r, false))}</ul></section>
      ) : (Object.keys(REGIONS) as Region[]).map((k) => {
        const here = majors.filter((r) => regionOf(r) === k);
        return here.length > 0 && (
          <section key={k}><h2>{REGIONS[k].name}</h2><ul className="wall">{here.map((r) => (
            <li key={r.key}><Link to={`/r/${r.slug}`} onClick={(e) => { if (first && !e.metaKey && !e.ctrlKey && !e.shiftKey) { e.preventDefault(); pick(r); } }}><Mark resort={r} size={120} /><b>{nameOf(r)}</b></Link></li>
          ))}</ul></section>
        );
      })}
    </main>
  );
}
