import { createReadStream, createWriteStream, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { z } from 'zod';
import { Convention, Difficulty } from '@snowglobe/shared';
import { getJson } from '../http.ts';

const BASE = 'https://tiles.openskimap.org';
const CACHE = new URL('../cache/', import.meta.url);

const Elev = z.object({ maxElevation: z.number().optional(), minElevation: z.number().optional() });
export const SkiAreaFeature = z.object({
  type: z.literal('Feature'),
  geometry: z.object({ type: z.enum(['Point', 'Polygon', 'MultiPolygon']), coordinates: z.array(z.unknown()) }),
  properties: z.object({
    id: z.string(),
    name: z.string().nullable(),
    status: z.string().nullable(),
    activities: z.array(z.string()),
    places: z.array(z.object({
      iso3166_1Alpha2: z.string(),
      iso3166_2: z.string().nullable(),
      localized: z.object({ en: z.object({ country: z.string(), region: z.string().nullable(), locality: z.string().nullable() }) }),
    })),
    sources: z.array(z.object({ type: z.enum(['openstreetmap', 'skimap.org']), id: z.string() })),
    websites: z.array(z.string()),
    statistics: Elev.extend({
      lifts: z.object({ byType: z.record(z.string(), z.object({ count: z.number() })) }),
      runs: z.object({ byActivity: z.object({ downhill: z.object({ byDifficulty: z.record(z.string(), z.object({ lengthInKm: z.number() })) }).optional() }) }).optional(),
    }).optional(),
  }),
});
export type SkiAreaFeature = z.infer<typeof SkiAreaFeature>;

type FileName = 'ski_areas' | 'runs' | 'lifts';
const path = (n: string) => new URL(n, CACHE);

/**
 * All files used together must come from one build, because features link to ski areas by an id that changes every build.
 * The cache is used as it is unless `refresh` is set, which keeps us well under the publisher's one-download-a-day limit.
 */
export async function ensureFiles(names: FileName[], refresh = false): Promise<void> {
  mkdirSync(CACHE, { recursive: true });
  const builds: Record<string, string> = existsSync(path('builds.json')) ? JSON.parse(readFileSync(path('builds.json'), 'utf8')) : {};
  const have = names.every((n) => existsSync(path(`${n}.geojson`)) && builds[n] && builds[n] === builds[names[0]!]);
  if (have && !refresh) return;
  const live = z.object({ run: z.object({ finishedAt: z.string() }) }).parse(await getJson(`${BASE}/metadata.json`)).run.finishedAt;
  const wanted = names.filter((n) => builds[n] !== live || !existsSync(path(`${n}.geojson`)));
  await Promise.all(wanted.map(async (n) => {
    const res = await fetch(`${BASE}/geojson/${n}.geojson`);
    if (!res.ok || !res.body) throw new Error(`${n} download failed: HTTP ${res.status}`);
    await pipeline(Readable.fromWeb(res.body as never), createWriteStream(path(`${n}.geojson.tmp`)));
  }));
  // Swap only once every file has arrived, so a dropped connection can never leave two builds mixed.
  for (const n of wanted) { renameSync(path(`${n}.geojson.tmp`), path(`${n}.geojson`)); builds[n] = live; }
  writeFileSync(path('builds.json'), JSON.stringify(builds));
}

/** Every feature is validated; a schema change fails loudly. */
export async function loadSkiAreas(): Promise<SkiAreaFeature[]> {
  return z.object({ features: z.array(SkiAreaFeature) }).parse(JSON.parse(readFileSync(path('ski_areas.geojson'), 'utf8'))).features;
}

const Pos = z.array(z.number()).min(2);
const Common = { name: z.string().nullable(), ref: z.string().nullable(), status: z.string().nullable(), skiAreas: z.array(z.object({ properties: z.object({ id: z.string() }) })) };
export const RunFeature = z.object({
  geometry: z.discriminatedUnion('type', [
    z.object({ type: z.literal('LineString'), coordinates: z.array(Pos) }),
    z.object({ type: z.literal('Polygon'), coordinates: z.array(z.array(Pos)) }),
  ]),
  properties: z.object({ ...Common, uses: z.array(z.string()), difficulty: Difficulty.nullable(), difficultyConvention: Convention }),
});
export const LiftFeature = z.object({
  geometry: z.discriminatedUnion('type', [
    z.object({ type: z.literal('LineString'), coordinates: z.array(Pos) }),
    z.object({ type: z.literal('MultiLineString'), coordinates: z.array(z.array(Pos)) }),
  ]),
  properties: z.object({ ...Common, liftType: z.string() }),
});
export type RunFeature = z.infer<typeof RunFeature>;
export type LiftFeature = z.infer<typeof LiftFeature>;

/** One feature per line; separators are commas at a line end or on a line of their own. */
export async function* readFeatures<T>(file: 'runs' | 'lifts', schema: z.ZodType<T>, wanted: (line: string) => boolean = () => true): AsyncGenerator<T> {
  const lines = createInterface({ input: createReadStream(path(`${file}.geojson`), { highWaterMark: 1 << 20 }), crlfDelay: Infinity });
  for await (const raw of lines) {
    if (raw.length < 20 || raw.startsWith('{"type": "FeatureCollection"') || !wanted(raw)) continue;
    yield schema.parse(JSON.parse(raw.replace(/^\s*,|,\s*$/g, '')));
  }
}
