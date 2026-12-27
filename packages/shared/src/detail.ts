import { z } from 'zod';
import { OpenReport } from './open.ts';
import { SnowSummary } from './schema.ts';

const n = z.number().nullable();
export const Conditions = z.object({
  elevationM: z.number(), observedAt: z.iso.datetime(),
  tempC: n, windKmh: n, gustKmh: n, freezingM: n, weatherCode: n,
});
/** A few hours of forecast. Snow is the total, temperature and wind are averages, gusts are the strongest. Null means not known. */
export const Block = z.object({
  from: z.iso.datetime(), hours: z.number().int().positive(),
  cm: n, tempC: n, windKmh: n, gustKmh: n,
});
export const Place = z.enum(['base', 'mid', 'summit']);
export type Place = z.infer<typeof Place>;
/**
 * Hour by hour from 4 pm yesterday to the end of tomorrow, local time. Item i covers the hour that starts i hours after `from`:
 * its snow, and the temperature and wind at its end. Always modeled. Null means not known.
 */
export const Hours = z.object({
  from: z.iso.datetime(), sourceName: z.string(),
  places: z.array(z.object({ place: Place, elevationM: z.number(), cm: z.array(n), tempC: z.array(n), windKmh: z.array(n), gustKmh: z.array(n) })),
});
export type Hours = z.infer<typeof Hours>;

/** `highC` and `gustKmh` are the warmest hour and the strongest gust from 8 am to 4 pm, at the forecast's height. Missing in files written before Choose, null when not known or already past. */
export const ForecastDay = z.object({ date: z.iso.date(), cm: n, highC: n.optional(), gustKmh: n.optional() });
export type ForecastDay = z.infer<typeof ForecastDay>;

export const ResortDetail = z.object({
  key: z.string(), generatedAt: z.iso.datetime(),
  /** IANA zone, for local time and for cutting the forecast into local days. */
  tz: z.string(),
  summary: SnowSummary,
  forecast: z.object({
    sourceName: z.string(), observedAt: z.iso.datetime(), elevationM: z.number(),
    /** Local calendar days. The first covers only what is left of today. */
    days: z.array(ForecastDay),
    /** Four local hours each, back to back. Missing in files written before 2026-12-27. */
    blocks: z.array(Block).optional(),
  }),
  /** Always modeled. Until the focus switch is on (SPEC.md 14), summit is fetched for tier 1 only and base for none. */
  mid: Conditions, summit: Conditions.nullable(), base: Conditions.nullable().optional(),
  hours: Hours.optional(),
  /** What the resort's own page says is open. Null or missing: show only the link. Check it with openToday first. */
  open: OpenReport.nullable().optional(),
  station: z.object({ triplet: z.string(), name: z.string(), distanceKm: z.number(), elevationM: z.number() }).nullable(),
});
export type Conditions = z.infer<typeof Conditions>;
export type Block = z.infer<typeof Block>;
export type ResortDetail = z.infer<typeof ResortDetail>;

const Days = <T extends z.ZodRawShape>(more: T) => z.object({ sourceName: z.string(), days: z.array(z.object({ date: z.iso.date(), cm: n, ...more })) });
/** season/{slug}.json: every finished day since November 1. The two kinds of source are never mixed, and modeled depth is left out. */
export const SeasonFile = z.object({ key: z.string(), from: z.iso.date(), station: Days({ depthCm: n }).nullable(), modeled: Days({}).nullable() });
export type SeasonFile = z.infer<typeof SeasonFile>;

/** The three daily layers inside the 72 h total, newest first. Null when the totals come from different kinds of source. */
export function snowBands(s: SnowSummary): { last24: number; to48: number; to72: number } | null {
  const { new24: a, new48: b, new72: c } = s;
  if (a.value === null || b.value === null || c.value === null || a.kind !== b.kind || b.kind !== c.kind) return null;
  return { last24: a.value, to48: Math.max(0, b.value - a.value), to72: Math.max(0, c.value - b.value) };
}
