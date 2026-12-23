import { z } from 'zod';

const Pt = z.tuple([z.number(), z.number()]);
const Line = z.array(Pt);
export const Convention = z.enum(['europe', 'japan', 'north_america']);
export const Difficulty = z.enum(['novice', 'easy', 'intermediate', 'advanced', 'expert', 'freeride', 'extreme']);

export const RunGeo = z.object({
  name: z.string().nullable(), ref: z.string().nullable(), difficulty: Difficulty.nullable(),
  /** Longest segment of its name. Only this one is labeled. */
  label: z.boolean(),
  /** A closed ring when area is true. */
  area: z.boolean(), line: Line,
});
export const LiftGeo = z.object({ name: z.string().nullable(), type: z.string(), line: Line });
export const ResortGeo = z.object({
  key: z.string(), convention: Convention,
  bounds: z.tuple([z.number(), z.number(), z.number(), z.number()]).nullable(),
  /** Camera bearing that looks back up the hill. Null when no run says which way is down. */
  bearing: z.number().nullable(),
  /** Run length by difficulty, from the publisher's own statistics. "other" is unrated. */
  km: z.partialRecord(z.enum([...Difficulty.options, 'other']), z.number()),
  website: z.url({ protocol: /^https?$/ }).nullable(),
  runs: z.array(RunGeo), lifts: z.array(LiftGeo),
});
export type RunGeo = z.infer<typeof RunGeo>;
export type LiftGeo = z.infer<typeof LiftGeo>;
export type ResortGeo = z.infer<typeof ResortGeo>;
export type Convention = z.infer<typeof Convention>;
export type Difficulty = z.infer<typeof Difficulty>;
