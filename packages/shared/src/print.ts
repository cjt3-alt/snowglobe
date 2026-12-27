import { z } from 'zod';

/** Parts of 1 from the top left of the picture, so the lines fit it at any size. */
const Pt = z.tuple([z.number(), z.number()]);
const Overlay = z.object({
  /** The stretches of each lift that nothing stands in front of. */
  lifts: z.array(z.object({ name: z.string().nullable(), parts: z.array(z.array(Pt)) })),
  labels: z.array(z.object({ name: z.string(), x: z.number(), y: z.number() })),
});
/** print/{slug}.json: what is drawn over a resort's mountain picture, print/{slug}-wide.webp or -tall.webp. */
export const Print = z.object({ key: z.string(), wide: Overlay, tall: Overlay });
export type Print = z.infer<typeof Print>;
