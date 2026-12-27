import { formatSnowfall } from '@snowglobe/shared';
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { warm } from '../../../../src/lib/data.ts';
import { suggestions } from '../../../../src/lib/favorites.ts';
import { ago, place } from '../../../../src/lib/format.ts';
import { createSearch } from '../../../../src/lib/search.ts';
import { openResort } from '../../router.ts';
import { useStore } from '../../store.ts';

const KIND = { reported: 'reported', station: 'station', modeled: 'modeled' } as const;

interface Props { id?: string; label?: string; /** Leaves one resort out. */ omit?: string; onPick?: (slug: string) => void }
/** The main search box, and the picker on the compare page. */
export function Search({ id = 'search', label, omit, onPick = openResort }: Props) {
  const { resorts, snow, units, favorites, home } = useStore();
  const [query, setQuery] = useState(''), [open, setOpen] = useState(false), [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  // Indexing 3,801 names takes a third of a second on a phone, so it waits until the globe is up or the first letter is typed.
  const search = useMemo(() => { let made: ReturnType<typeof createSearch> | null = null; return () => (made ??= resorts && createSearch(resorts)); }, [resorts]);
  useEffect(() => { const t = setTimeout(search, 2500); return () => clearTimeout(t); }, [search]);
  const idle = useMemo(() => suggestions(home ? [home, ...favorites.filter((k) => k !== home)] : favorites, resorts ?? [], (k) => snow?.byKey.get(k)?.new72.value ?? null), [favorites, home, resorts, snow]);
  const typed = query.trim() !== '';
  const keep = (i: number) => resorts?.[i]?.slug !== omit;
  const favs = idle.favorites.filter(keep), mine = favs.length && home && resorts![favs[0]!]!.key === home ? 1 : 0, popular = idle.popular.filter(keep);
  const hits = typed ? (search()?.(query, omit ? 9 : 8) ?? []).filter(keep).slice(0, 8) : [...favs, ...popular];
  const current = resorts?.[hits[active] ?? -1];

  // Warm the files for the highlighted row, so they are there on landing.
  useEffect(() => { if (open && typed && current) warm(current.slug); }, [open, typed, current]);
  useEffect(() => {
    const key = (e: globalThis.KeyboardEvent) => {
      if (label || useStore.getState().about || useStore.getState().compare) return; // the shortcut belongs to the main box
      const el = e.target as HTMLElement, typing = /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) && (el as HTMLInputElement).type !== 'radio';
      if ((e.key === '/' && !typing) || (e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey))) { e.preventDefault(); input.current?.focus(); input.current?.select(); setOpen(true); }
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [label]);

  const pick = (i: number | undefined) => {
    const r = resorts?.[i ?? -1];
    if (!r) return;
    setOpen(false); setQuery(''); setActive(0);
    input.current?.blur();
    onPick(r.slug);
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) setOpen(true);
      else if (hits.length) {
        const next = (active + (e.key === 'ArrowDown' ? 1 : hits.length - 1)) % hits.length;
        setActive(next);
        document.getElementById(`${id}-hit-${next}`)?.scrollIntoView({ block: 'nearest' });
      }
    } else if (e.key === 'Enter' && open) { e.preventDefault(); pick(hits[active]); }
    else if (e.key === 'Escape' && open) { e.stopPropagation(); setOpen(false); }
  };

  const row = (i: number, n: number) => {
    const r = resorts![i]!, s = snow?.byKey.get(r.key)?.new72;
    return (
      <li key={r.key} id={`${id}-hit-${n}`} role="option" aria-selected={n === active} onMouseMove={() => n !== active && setActive(n)} onMouseDown={(e) => e.preventDefault()} onClick={() => pick(i)}>
        <span><strong>{r.name}</strong><span className="where">{place(r)}</span></span>
        <span className="hit-snow">{s && s.value !== null ? <>{formatSnowfall(s.value, units)}<span className="where">72 h, {KIND[s.kind]}, {ago(s.observedAt)}</span></> : <span className="where">No reading</span>}</span>
      </li>
    );
  };

  return (
    <div className="search">
      <input
        ref={input} id={id} type="text" role="combobox" autoComplete="off" spellCheck={false} placeholder="Search resorts" aria-label={label ?? 'Search resorts by name, region or country'}
        aria-expanded={open} aria-controls={`${id}-results`} aria-autocomplete="list" aria-activedescendant={open && hits.length ? `${id}-hit-${active}` : undefined}
        value={query} onChange={(e) => { setQuery(e.target.value); setActive(0); setOpen(true); }} onClick={() => setOpen(true)} onBlur={() => setOpen(false)} onKeyDown={onKey}
      />
      {open && resorts && (
        <div className="results">
          <div id={`${id}-results`} role="listbox" aria-label="Resorts">
            {typed ? <ul role="presentation">{hits.map(row)}</ul> : (
              <>
                <Group title="My mountain" rows={favs.slice(0, mine).map(row)} />
                <Group title="Favorites" rows={favs.slice(mine).map((i, n) => row(i, mine + n))} />
                <Group title="Most new snow, last 72 hours" rows={popular.map((i, n) => row(i, favs.length + n))} />
              </>
            )}
          </div>
          {typed && !hits.length && <p role="status">No resort matches “{query.trim()}”.</p>}
        </div>
      )}
    </div>
  );
}

function Group({ title, rows }: { title: string; rows: ReactNode[] }) {
  const id = useId();
  return rows.length ? <><p id={id}>{title}</p><ul role="group" aria-labelledby={id}>{rows}</ul></> : null;
}
