import { formatSnowfall } from '@snowglobe/shared';
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { warm } from '../../lib/data.ts';
import { place } from '../../lib/format.ts';
import { createSearch } from '../../lib/search.ts';
import { openResort } from '../../router.ts';
import { useStore } from '../../store.ts';

const KIND = { reported: 'reported', station: 'station', modeled: 'modeled' } as const;

export function Search() {
  const { resorts, snow, units } = useStore();
  const [query, setQuery] = useState(''), [open, setOpen] = useState(false), [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const search = useMemo(() => (resorts ? createSearch(resorts) : null), [resorts]);
  const popular = useMemo(() => {
    if (!resorts || !snow) return [];
    const v = (i: number) => snow.byKey.get(resorts[i]!.key)?.new72.value ?? -1;
    return resorts.map((_, i) => i).filter((i) => v(i) > 0).sort((a, b) => v(b) - v(a)).slice(0, 8);
  }, [resorts, snow]);
  const typed = query.trim() !== '';
  const hits = typed ? (search?.(query) ?? []) : popular;
  const current = resorts?.[hits[active] ?? -1];

  // Warm the files for the highlighted row, so they are there on landing.
  useEffect(() => { if (open && typed && current) warm(current.slug); }, [open, typed, current]);
  useEffect(() => {
    const key = (e: globalThis.KeyboardEvent) => {
      const el = e.target as HTMLElement, typing = /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) && (el as HTMLInputElement).type !== 'radio';
      if ((e.key === '/' && !typing) || (e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey))) { e.preventDefault(); input.current?.focus(); input.current?.select(); setOpen(true); }
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, []);

  const pick = (i: number | undefined) => {
    const r = resorts?.[i ?? -1];
    if (!r) return;
    setOpen(false); setQuery(''); setActive(0);
    input.current?.blur();
    openResort(r.slug);
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) setOpen(true);
      else if (hits.length) setActive((active + (e.key === 'ArrowDown' ? 1 : hits.length - 1)) % hits.length);
    } else if (e.key === 'Enter' && open) { e.preventDefault(); pick(hits[active]); }
    else if (e.key === 'Escape' && open) { e.stopPropagation(); setOpen(false); }
  };

  return (
    <div className="search">
      <input
        ref={input} id="search" type="text" role="combobox" autoComplete="off" spellCheck={false} placeholder="Search resorts" aria-label="Search resorts by name, region or country"
        aria-expanded={open} aria-controls="search-results" aria-autocomplete="list" aria-activedescendant={open && hits.length ? `hit-${active}` : undefined}
        value={query} onChange={(e) => { setQuery(e.target.value); setActive(0); setOpen(true); }} onClick={() => setOpen(true)} onBlur={() => setOpen(false)} onKeyDown={onKey}
      />
      {open && resorts && (
        <div className="results">
          {!typed && hits.length > 0 && <p>Most new snow, last 72 hours</p>}
          <ul id="search-results" role="listbox" aria-label="Resorts">
            {hits.map((i, n) => {
              const r = resorts[i]!, s = snow?.byKey.get(r.key)?.new72;
              return (
                <li key={r.key} id={`hit-${n}`} role="option" aria-selected={n === active} onMouseMove={() => n !== active && setActive(n)} onMouseDown={(e) => e.preventDefault()} onClick={() => pick(i)}>
                  <span><strong>{r.name}</strong><span className="where">{place(r)}</span></span>
                  <span className="hit-snow">{s && s.value !== null ? <>{formatSnowfall(s.value, units)}<span className="where">72 h, {KIND[s.kind]}</span></> : <span className="where">No reading</span>}</span>
                </li>
              );
            })}
          </ul>
          {typed && !hits.length && <p role="status">No resort matches “{query.trim()}”.</p>}
        </div>
      )}
    </div>
  );
}
