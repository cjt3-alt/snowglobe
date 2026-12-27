import { isOpen, openToday, type OpenReport, type OpenStatus, type ResortDetail } from '@snowglobe/shared';
import { REPORTS } from '../../lib/reports.ts';
import { when } from '../../lib/today.ts';

const WORD: Record<OpenStatus, string> = { open: 'open', marginal: 'open, thin cover', hold: 'on hold', closed: 'closed', unknown: 'not clear' };
const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

/** What the resort itself says is open today, where we may read its page. Everywhere else, and on any other day, the link alone. */
export function Open({ slug, name, site, detail, now }: { slug: string; name: string; site: string | null | undefined; detail: ResortDetail | null | undefined; now: number }) {
  const report = detail ? openToday(detail.open, now, detail.tz) : null, link = report?.url ?? REPORTS[slug] ?? site;
  if (!report && site === undefined && !link) return null; // still loading
  return (
    <section className="open">
      <h2>What’s open</h2>
      {report ? <Today report={report} tz={detail!.tz} now={now} /> : link && <p>{name} posts its own lift and trail report.</p>}
      {link ? <a className="button" href={link} target="_blank" rel="noopener noreferrer">{report || REPORTS[slug] ? `Open ${name}’s report` : `Go to ${new URL(link).hostname.replace(/^www\./, '')}`}</a>
        : <p>We have no web address for {name}. Look up its lift report before you go.</p>}
    </section>
  );
}

function Today({ report: r, tz, now }: { report: OpenReport; tz: string; now: number }) {
  const { lifts, trails } = r, unit = trails.unit === 'section' ? 'run section' : 'trail';
  const areas = [...new Set(trails.list.map((t) => t.area))];
  return (
    <>
      {/* Without a total the page does not list everything, so nothing here may sound complete. */}
      <p>{lifts.total === null ? `${plural(lifts.open, 'lift')} on its list ${lifts.open === 1 ? 'is' : 'are'} open` : `${lifts.open} of ${plural(lifts.total, 'lift')} are open`}, and {trails.total === null ? plural(trails.open, unit) : `${trails.open} of ${plural(trails.total, unit)}`}. {trails.groomed} {trails.groomed === 1 ? 'is' : 'are'} groomed.{lifts.total === null && ' Its list does not cover every lift.'}</p>
      <p className="source"><b>Reported</b> by {r.sourceName}, {r.updatedAt ? `updated ${when(r.updatedAt, tz, now)}` : `${r.updatedText ? `whose page says “${r.updatedText}”, ` : ''}read ${when(r.readAt, tz, now)}`}.</p>
      <details><summary>Lifts</summary><ul>{lifts.list.map((l, i) => <li key={i} className={isOpen(l.status) ? '' : 'shut'}><b>{l.name}</b> {WORD[l.status]}{l.hours && `, ${l.hours}`}</li>)}</ul></details>
      <details><summary>{trails.unit === 'section' ? 'Run sections' : 'Trails'}</summary>{areas.map((a) => <div key={a}><h3>{a}</h3><ul>{trails.list.filter((t) => t.area === a).map((t, i) => <li key={i} className={isOpen(t.status) ? '' : 'shut'}><b>{t.name}</b> {WORD[t.status]}{t.groomed && ', groomed'}</li>)}</ul></div>)}</details>
    </>
  );
}
