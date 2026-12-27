import { z } from 'zod';

export const SourceKind = z.enum(['reported', 'station', 'modeled']);
export type SourceKind = z.infer<typeof SourceKind>;

export const Reading = z.object({
  value: z.number().nullable(), // metric: cm, m, °C, km/h
  kind: SourceKind,
  sourceName: z.string(),
  observedAt: z.iso.datetime(),
  elevationM: z.number().optional(),
  note: z.string().optional(),
});
export type Reading = z.infer<typeof Reading>;

/** New snow from 4 pm yesterday to 8 am today, or to the latest reading before that. Local time. */
export const Overnight = Reading.extend({ from: z.iso.datetime(), to: z.iso.datetime() });
export type Overnight = z.infer<typeof Overnight>;
/** All new snow since the season began. Null when over 10% of the days are not known. */
export const SeasonTotal = Reading.extend({ from: z.iso.date() });
export type SeasonTotal = z.infer<typeof SeasonTotal>;

export const ResortIndex = z.object({
  key: z.string(),
  slug: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string(),
  /** Full name as mapped, when it adds a local script or a second name. */
  alt: z.string().optional(),
  center: z.tuple([z.number(), z.number()]),
  country: z.string(),
  region: z.string().nullable(),
  locality: z.string().nullable(),
  minM: z.number(),
  maxM: z.number(),
  lifts: z.number().int(),
  tier: z.union([z.literal(1), z.literal(2), z.literal(3)]),
});
export type ResortIndex = z.infer<typeof ResortIndex>;
export const ResortsFile = z.array(ResortIndex);

export const SnowSummary = z.object({
  key: z.string(),
  new24: Reading, new48: Reading, new72: Reading,
  next72: Reading,
  depth: Reading,
  /** Missing in files written before the rebuild, and in snow.json until the focus switch is on (SPEC.md 14). */
  overnight: Overnight.optional(),
  season: SeasonTotal.optional(),
});
export type SnowSummary = z.infer<typeof SnowSummary>;
export const SnowFile = z.object({
  generatedAt: z.iso.datetime(),
  resorts: z.array(SnowSummary),
});
export type SnowFile = z.infer<typeof SnowFile>;
export type SnowField = 'new24' | 'new48' | 'new72' | 'next72' | 'depth';

/** Modeled depth is never shown (decided 2026-12-23). The pipeline drops it too; this covers older files. */
export const hideModeledDepth = (s: SnowSummary): SnowSummary =>
  s.depth.kind === 'modeled' && s.depth.value !== null ? { ...s, depth: { ...s.depth, value: null } } : s;

const RANK: Record<SourceKind, number> = { reported: 0, station: 1, modeled: 2 };
/** Reported beats Station beats Modeled, per field, skipping sources with no value. */
export function pickBest(readings: (Reading | null | undefined)[]): Reading | null {
  const present = readings.filter((r): r is Reading => !!r).sort((a, b) => RANK[a.kind] - RANK[b.kind]);
  return present.find((r) => r.value !== null) ?? present[0] ?? null;
}
