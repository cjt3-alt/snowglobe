import { fold, ResortsFile, type ResortGeo, type ResortIndex } from '@snowglobe/shared';
import type { SkiAreaFeature } from '../sources/openskidata.ts';

/** key -> slug. Committed. A slug that has been published never changes. */
export type SlugRegistry = Record<string, string>;
export interface Overrides { exclude: string[]; rename: Record<string, string> }

export const slugify = (s: string) =>
  fold(s).toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

/** OSM packs names as "祇園山スキー場, Gionyama Ski Area". Show the Latin part first when there is one. */
export function displayName(raw: string): string {
  const parts = raw.split(/,\s*/);
  if (/[a-z]/i.test(fold(parts[0]!))) return raw;
  return parts.find((p) => /[a-z]/i.test(fold(p))) ?? raw;
}

function outerPoints(g: SkiAreaFeature['geometry']): [number, number][] {
  const c = g.coordinates as never;
  if (g.type === 'Point') return [c];
  if (g.type === 'Polygon') return c[0];
  return (c as [number, number][][][]).flatMap((p) => p[0]!);
}
export function centerOf(g: SkiAreaFeature['geometry']): [number, number] {
  const pts = outerPoints(g);
  let w = Infinity, e = -Infinity, s = Infinity, n = -Infinity;
  for (const [x, y] of pts) { w = Math.min(w, x); e = Math.max(e, x); s = Math.min(s, y); n = Math.max(n, y); }
  return [+((w + e) / 2).toFixed(5), +((s + n) / 2).toFixed(5)];
}

/** Never uses properties.id: that hash changes between builds. */
export function stableKey(f: SkiAreaFeature, known: SlugRegistry): string | null {
  const osm = f.properties.sources.filter((s) => s.type === 'openstreetmap').map((s) => s.id).sort();
  const sk = f.properties.sources.filter((s) => s.type === 'skimap.org').map((s) => `skimap/${s.id}`).sort();
  // Keep the published key if a resort that only had a Skimap id later gains an OSM id.
  return osm.find((k) => k in known) ?? sk.find((k) => k in known) ?? osm[0] ?? sk[0] ?? null;
}

const liftCount = (f: SkiAreaFeature) =>
  Object.values(f.properties.statistics?.lifts.byType ?? {}).reduce((n, t) => n + t.count, 0);

export function buildResorts(features: SkiAreaFeature[], published: SlugRegistry, ov: Overrides) {
  const slugs: SlugRegistry = { ...published };
  const taken = new Set(Object.values(slugs));
  const used = new Set<string>();
  const drafts: Omit<ResortIndex, 'slug'>[] = [];
  const iso2 = new Map<string, string | null>();
  /** This build's ski area id -> our key. Valid only for runs and lifts from the same build. */
  const idToKey = new Map<string, string>();
  const facts = new Map<string, Pick<ResortGeo, 'km' | 'website'>>();

  for (const f of features) {
    const p = f.properties, st = p.statistics;
    if (!p.name || p.status !== 'operating' || !p.activities.includes('downhill')) continue;
    if (st?.minElevation === undefined || st.maxElevation === undefined) continue;
    const lifts = liftCount(f);
    if (lifts < 1 || st.maxElevation - st.minElevation < 50) continue;
    let key = stableKey(f, slugs);
    if (!key || ov.exclude.includes(key)) continue;
    if (used.has(key)) {
      const alt = p.sources.map((s) => (s.type === 'openstreetmap' ? s.id : `skimap/${s.id}`)).find((k) => !used.has(k));
      if (!alt) { console.warn(`duplicate key ${key} (${p.name}), skipped`); continue; }
      key = alt;
    }
    used.add(key);
    idToKey.set(p.id, key);
    facts.set(key, {
      km: Object.fromEntries(Object.entries(st.runs?.byActivity.downhill?.byDifficulty ?? {}).map(([d, x]) => [d, +x.lengthInKm.toFixed(1)])),
      website: p.websites.find((w) => /^https?:\/\//.test(w) && URL.canParse(w)) ?? null,
    });
    const shown = ov.rename[key] ?? displayName(p.name);
    const place = p.places[0];
    iso2.set(key, place?.iso3166_2 ?? null);
    drafts.push({
      key, name: shown, ...(shown !== p.name ? { alt: p.name } : {}), center: centerOf(f.geometry),
      country: place?.iso3166_1Alpha2 ?? 'XX', region: place?.localized.en.region ?? null, locality: place?.localized.en.locality ?? null,
      minM: Math.round(st.minElevation), maxM: Math.round(st.maxElevation), lifts,
      tier: lifts >= 10 ? 1 : lifts >= 3 ? 2 : 3,
    });
  }

  // Assign new slugs biggest-first, so the best-known resort gets the clean one.
  drafts.sort((a, b) => b.lifts - a.lifts || (a.key < b.key ? -1 : 1));
  const resorts = drafts.map((d): ResortIndex => {
    let slug = slugs[d.key];
    if (!slug) {
      const place = slugify(iso2.get(d.key) ?? d.country), id = slugify(d.key);
      const name = slugify(d.name) || slugify(d.locality ?? '') || 'resort';
      const options = [`${name}-${place}`, ...(d.locality && slugify(d.locality) ? [`${name}-${slugify(d.locality)}-${place}`] : []), `${name}-${place}-${id}`];
      slug = options.find((o) => !taken.has(o))!;
      slugs[d.key] = slug;
      taken.add(slug);
    }
    return { ...d, slug };
  });
  return { resorts: ResortsFile.parse(resorts), slugs, iso2, idToKey, facts };
}
