import { z } from 'zod';
import { SnowSummary } from './schema.ts';

const n = z.number().nullable();
export const Conditions = z.object({
  elevationM: z.number(), observedAt: z.iso.datetime(),
  tempC: n, windKmh: n, gustKmh: n, freezingM: n, weatherCode: n,
});
export const ResortDetail = z.object({
  key: z.string(), generatedAt: z.iso.datetime(),
  /** IANA zone, for local time and for cutting the forecast into local days. */
  tz: z.string(),
  summary: SnowSummary,
  forecast: z.object({
    sourceName: z.string(), observedAt: z.iso.datetime(), elevationM: z.number(),
    /** Local calendar days. The first covers only what is left of today. */
    days: z.array(z.object({ date: z.iso.date(), cm: n })),
  }),
  /** Always modeled. Summit is fetched for tier 1 only. */
  mid: Conditions, summit: Conditions.nullable(),
  station: z.object({ triplet: z.string(), name: z.string(), distanceKm: z.number(), elevationM: z.number() }).nullable(),
});
export type Conditions = z.infer<typeof Conditions>;
export type ResortDetail = z.infer<typeof ResortDetail>;

/** The three daily layers inside the 72 h total, newest first. Null when the totals come from different kinds of source. */
export function snowBands(s: SnowSummary): { last24: number; to48: number; to72: number } | null {
  const { new24: a, new48: b, new72: c } = s;
  if (a.value === null || b.value === null || c.value === null || a.kind !== b.kind || b.kind !== c.kind) return null;
  return { last24: a.value, to48: Math.max(0, b.value - a.value), to72: Math.max(0, c.value - b.value) };
}
