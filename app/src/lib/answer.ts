import { formatSnowfall, type ResortDetail, type SnowSummary, type Units } from '@snowglobe/shared';

/** With at least this much new snow in 72 hours, new snow is the big number and depth comes second. */
export const leadsWithNews = (s: SnowSummary) => s.depth.value === null || (s.new72.value !== null && s.new72.value >= 2.54);

/** A forecast day counts as snowy from here. Less is "little or no snow". */
const SNOWY_CM = 1;

/** What fell, in one sentence. Unknown is said, never guessed. */
export function pastSentence(s: SnowSummary, units: Units): string {
  const { value, kind } = s.new72;
  if (value === null) return 'No reading of new snow for the last 3 days.';
  if (value === 0) return kind === 'modeled' ? 'Probably no new snow in 3 days.' : 'No new snow in 3 days.';
  const amount = formatSnowfall(value, units);
  if (amount.startsWith('under')) return `U${amount.slice(1)} of new snow in 3 days.`;
  return `${kind === 'modeled' ? 'About ' : ''}${amount} of new snow in 3 days.`;
}

/**
 * What is coming, in one sentence: when the next snow starts and how much falls before it stops.
 * It says "no snow", not "dry", because the forecast we keep has no rain in it.
 */
export function nextSentence(days: ResortDetail['forecast']['days'], today: string, units: Units, say: (cm: number, units: Units) => string = formatSnowfall): string {
  // Stop at the first unknown day: nothing can be said about what lies past it.
  const ahead = days.filter((d) => d.date >= today), gap = ahead.findIndex((d) => d.cm === null);
  const known = (gap < 0 ? ahead : ahead.slice(0, gap)).map((d) => ({ date: d.date, cm: d.cm! }));
  if (known.length === 0) return 'No forecast right now.';

  const tomorrow = new Date(Date.parse(`${today}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
  const name = (date: string) => (date === today ? 'today' : date === tomorrow ? 'tomorrow' : new Intl.DateTimeFormat('en-US', { weekday: 'long', timeZone: 'UTC' }).format(new Date(`${date}T12:00:00Z`)));
  const quiet = (list: typeof known) => (list.every((d) => d.cm === 0) ? 'No snow' : 'Little or no snow');

  const start = known.findIndex((d) => d.cm >= SNOWY_CM);
  if (start < 0) return `${quiet(known)} forecast ${known.length === 1 ? 'today' : `through ${name(known.at(-1)!.date)}`}.`;
  let end = start;
  while (known[end + 1] && known[end + 1]!.cm >= SNOWY_CM) end++;

  const total = known.slice(start, end + 1).reduce((sum, d) => sum + d.cm, 0), text = say(total, units);
  const amount = text.startsWith('under') ? text : `about ${text}`, last = name(known[end]!.date);
  const when = end > start ? `by ${last}` : last === 'today' || last === 'tomorrow' ? last : 'that day';
  const more = known.slice(end + 1).some((d) => d.cm >= SNOWY_CM) ? ' More after that.' : '';
  if (start === 0) return `${amount[0]!.toUpperCase()}${amount.slice(1)} forecast ${when}.${more}`;
  return `${quiet(known.slice(0, start))} ${start === 1 ? name(known[0]!.date) : `until ${name(known[start]!.date)}`}, then ${amount} ${when}.${more}`;
}
