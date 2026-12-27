import type { ResortIndex } from '@snowglobe/shared';
import { useMemo, useState, type FormEvent } from 'react';
import { Mark } from '../../components/Mark.tsx';
import { place } from '../../lib/format.ts';
import { nameOf } from '../../lib/region.ts';
import { createSearch } from '../../lib/search.ts';
import { useStore } from '../../store.ts';

/** Finds a mountain by name and puts it beside the others. */
export function Add({ taken, add }: { taken: ResortIndex[]; add: (r: ResortIndex) => void }) {
  const all = useStore((s) => s.resorts)!, [query, setQuery] = useState('');
  const find = useMemo(() => { let made: ReturnType<typeof createSearch> | null = null; return (q: string) => (made ??= createSearch(all))(q, 10).map((i) => all[i]!); }, [all]);
  const typed = query.trim() !== '', hits = typed ? find(query).filter((r) => !taken.includes(r)).slice(0, 5) : [];
  const pick = (r: ResortIndex) => { add(r); setQuery(''); };
  return (
    <div className="add">
      <form role="search" onSubmit={(e: FormEvent) => { e.preventDefault(); if (hits[0]) pick(hits[0]); }}>
        <label htmlFor="add">Add a mountain by name</label>
        <input id="add" type="search" autoComplete="off" spellCheck={false} value={query} onChange={(e) => setQuery(e.target.value)} />
      </form>
      <div aria-live="polite">{typed && (hits.length ? <ul className="rows">{hits.map((r) => (
        <li key={r.key}><button type="button" className="row" onClick={() => pick(r)}><Mark resort={r} size={48} /><span><b>{nameOf(r)}</b><small>{place(r)}</small></span></button></li>
      ))}</ul> : <p>No other mountain in the United States or Canada matches “{query.trim()}”.</p>)}</div>
    </div>
  );
}
