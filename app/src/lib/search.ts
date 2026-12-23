import { words, type ResortIndex } from '@snowglobe/shared';
import MiniSearch from 'minisearch';
import { countryName } from './format.ts';

const GENERIC = new Set(['ski', 'area', 'resort', 'mountain', 'mt', 'mount', 'skigebiet', 'station', 'de', 'the', 'snow', 'skiing', 'club', 'park']);

/** Exact core name, name prefix, word prefix, place prefix, then fuzzy. Bigger resorts first within each. */
export function createSearch(resorts: ResortIndex[]) {
  const docs = resorts.map((r, i) => {
    const name = words(r.name);
    return { i, name, joined: name.join(' '), core: name.filter((w) => !GENERIC.has(w)).join(' '), alt: words(r.alt ?? ''), place: words(`${r.region ?? ''} ${r.locality ?? ''} ${countryName(r.country) ?? ''}`) };
  });
  const mini = new MiniSearch<(typeof docs)[number]>({
    idField: 'i', fields: ['name', 'alt', 'place'],
    extractField: (d, f) => (f === 'i' ? d.i : (d[f as 'name'] as string[]).join(' ')) as string,
    tokenize: words, processTerm: (t) => t,
    searchOptions: { prefix: true, fuzzy: (t) => (t.length > 3 ? 0.25 : false), combineWith: 'AND', boost: { name: 3, alt: 2 } },
  });
  mini.addAll(docs);

  return (query: string, limit = 8): number[] => {
    const q = words(query), joined = q.join(' ');
    if (!q.length) return [];
    const covers = (list: string[]) => q.every((t) => list.some((w) => w.startsWith(t)));
    const rank = (d: (typeof docs)[number]) =>
      d.core === joined || d.joined === joined ? 0 : d.joined.startsWith(joined) ? 1 : covers([...d.name, ...d.alt]) ? 2 : covers([...d.name, ...d.alt, ...d.place]) ? 3 : 4;
    return mini.search(query)
      .map((h) => ({ i: h.id as number, score: h.score, rank: rank(docs[h.id as number]!), lifts: resorts[h.id as number]!.lifts }))
      .sort((a, b) => a.rank - b.rank || (a.rank === 4 ? b.score - a.score : b.lifts - a.lifts) || b.score - a.score)
      .slice(0, limit).map((h) => h.i);
  };
}
