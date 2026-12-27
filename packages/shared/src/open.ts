import { z } from 'zod';

/** `marginal` is open with thin cover. `unknown` is a word on the page we do not recognize, and never counts as open. */
export const OpenStatus = z.enum(['open', 'marginal', 'hold', 'closed', 'unknown']);
export type OpenStatus = z.infer<typeof OpenStatus>;
export const TrailRating = z.enum(['easier', 'more', 'most', 'expert']);
export type TrailRating = z.infer<typeof TrailRating>;

const count = z.number().int().nonnegative();
/** What a resort's own page says is open (SPEC.md 4.5.1). Always Reported, and shown with the resort's name and a time. */
export const OpenReport = z.object({
  sourceName: z.string(), url: z.url(),
  /** When we read the page. */
  readAt: z.iso.datetime(),
  /** The day the page says it is about. */
  reportDay: z.iso.date(),
  /** The page's own update time. Null when it cannot be placed in a time zone; then `updatedText` has its words. */
  updatedAt: z.iso.datetime().nullable(), updatedText: z.string().nullable(),
  /** A total is null when the page does not list everything, so "3 of 3" is never claimed. */
  lifts: z.object({ open: count, total: count.nullable(), list: z.array(z.object({ name: z.string(), status: OpenStatus, hours: z.string().nullable() })) }),
  trails: z.object({
    open: count, total: count.nullable(), groomed: count,
    /** `section`: the page splits trails into parts, so one trail can be listed more than once. */
    unit: z.enum(['trail', 'section']),
    list: z.array(z.object({ name: z.string(), area: z.string(), rating: TrailRating.nullable(), status: OpenStatus, groomed: z.boolean() })),
  }),
});
export type OpenReport = z.infer<typeof OpenReport>;

export const isOpen = (s: OpenStatus) => s === 'open' || s === 'marginal';
export const localDay = (ms: number, tz: string) => new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(ms);

/** The report if it is about today and was read today, resort time. Otherwise null, and only the link is shown. */
export function openToday(report: OpenReport | null | undefined, now: number, tz: string): OpenReport | null {
  const today = localDay(now, tz);
  return report && report.reportDay === today && localDay(Date.parse(report.readAt), tz) === today ? report : null;
}
