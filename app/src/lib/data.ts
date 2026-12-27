import { hideModeledDepth, Print, ResortDetail, ResortGeo, ResortsFile, SeasonFile, SnowFile, type ResortIndex, type SnowSummary } from '@snowglobe/shared';
import { link } from './base.ts';

const get = async (path: string) => {
  const res = await fetch(link(`/${path}`));
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
  return res.json();
};
export const loadResorts = async (): Promise<ResortIndex[]> => ResortsFile.parse(await get('data/resorts.json'));
export const loadSnow = async () => {
  const f = SnowFile.parse(await get('data/snow.json'));
  for (const c of caches) c.clear();
  return { generatedAt: f.generatedAt, byKey: new Map<string, SnowSummary>(f.resorts.map((r) => [r.key, hideModeledDepth(r)])) };
};
const caches: Map<string, unknown>[] = [];
/** Cached, so warming a file on hover and using it on landing cost one request. A failure is not cached. */
function perResort<T>(folder: string, parse: (json: unknown) => T): (slug: string) => Promise<T | null> {
  const cache = new Map<string, Promise<T | null>>();
  caches.push(cache);
  return (slug) => {
    let p = cache.get(slug);
    if (!p) {
      p = get(`data/${folder}/${slug}.json`).then(parse).catch((e) => { console.error(e); cache.delete(slug); return null; });
      cache.set(slug, p);
    }
    return p;
  };
}
export const loadGeo = perResort('geo', (j) => ResortGeo.parse(j));
export const loadDetail = perResort('detail', (j) => { const d = ResortDetail.parse(j); return { ...d, summary: hideModeledDepth(d.summary) }; });
/** The lifts and names drawn over the mountain picture. Null until the picture has been drawn. */
export const loadPrint = perResort('print', (j) => Print.parse(j));
export const loadSeason = perResort('season', (j) => SeasonFile.parse(j));
/** Fetch both files early, on hover or when a search row is highlighted. */
export const warm = (slug: string) => { void loadGeo(slug); void loadDetail(slug); };
/** The data is refreshed about once a day, so a little over a day means one was missed. */
export const STALE_MS = 26 * 3_600_000;
