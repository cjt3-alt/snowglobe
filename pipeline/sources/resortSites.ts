import { isOpen, OpenReport, type OpenStatus, type TrailRating } from '@snowglobe/shared';

/**
 * Readers for resorts' own status pages. Only resorts on the allowed list in SPEC.md 4.5.1 may be added, after checking their terms again.
 * A reader takes facts only, and throws when the page is not what it expects: nothing shown beats a closed lift shown as open.
 */
export interface SiteReader { sourceName: string; url: string; tz: string; parse(html: string): Omit<OpenReport, 'sourceName' | 'url' | 'readAt'> }

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', ndash: '–' };
const text = (html: string) => html.replace(/<[^>]*>/g, '')
  .replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (all, hex, dec, name) => (hex ? String.fromCodePoint(parseInt(hex, 16)) : dec ? String.fromCodePoint(+dec) : (ENTITIES[name] ?? all)))
  .replace(/\s+/g, ' ').trim();
function need<T>(value: T | null | undefined, what: string): T {
  if (value === null || value === undefined) throw new Error(`Page changed: no ${what}`);
  return value;
}
const check = (ok: boolean, what: string) => { if (!ok) throw new Error(`Page changed: ${what}`); };
const pick = (html: string, re: RegExp, what: string) => need(re.exec(html)?.[1], what);
/** Pieces that start with `start`, up to the next one. */
const pieces = (html: string, start: RegExp) => html.split(start).slice(1);
const openCount = (list: { status: OpenStatus }[]) => list.filter((x) => isOpen(x.status)).length;
function known(list: { status: OpenStatus }[]) { check(list.filter((x) => x.status === 'unknown').length <= list.length / 10, 'too many unknown statuses'); }

/** A clock time in a zone, as an instant. */
export function zonedTime(day: string, hour: number, minute: number, tz: string): string {
  const wall = Date.parse(`${day}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00Z`);
  const shown = (ms: number) => Date.parse(`${new Intl.DateTimeFormat('sv-SE', { timeZone: tz, dateStyle: 'short', timeStyle: 'medium' }).format(ms).replace(' ', 'T')}Z`);
  const first = wall - (shown(wall) - wall);
  return new Date(first - (shown(first) - wall)).toISOString();
}

const icon = (html: string, cell: string) => new RegExp(`class="[^"]*\\b${cell}\\b[^"]*"[^>]*>\\s*<img[^>]*?/icon-([a-z-]+)\\.svg`).exec(html)?.[1];
const ICON_STATUS: Record<string, OpenStatus> = { open: 'open', closed: 'closed', 'on-hold': 'hold' };
const ICON_RATING: Record<string, TrailRating> = { easier: 'easier', 'more-difficult': 'more', 'most-difficult': 'most', 'expert-only': 'expert' };

/** Paused, not in SITE_READERS: the site answered our first visit with HTTP 403 (SPEC.md 4.5.1). Only the resort's permission brings it back. */
export const whiteface: SiteReader = {
  sourceName: 'Whiteface', url: 'https://whiteface.com/mountain/conditions/', tz: 'America/New_York',
  parse(html) {
    const updatedText = text(pick(html, /class="last-update">([\s\S]*?<\/span>[\s\S]*?)<\/span>/, 'update time')).replace(/^Updated:\s*/, '').replace(' ,', ',');
    const t = need(/^(\d{1,2}):(\d\d) ([AP])M, (\w+ \d{1,2}, \d{4})$/.exec(updatedText), 'readable update time');
    const date = new Date(`${t[4]} UTC`);
    check(!Number.isNaN(+date), 'unreadable date');
    const reportDay = date.toISOString().slice(0, 10);
    const headline = (box: string) => {
      const m = need(new RegExp(`class="report-box ${box}">[\\s\\S]*?class="primary">\\s*(\\d+)\\s*</span>\\s*<span class="secondary">\\s*of (\\d+)`).exec(html), `${box} count`);
      return { open: +m[1]!, total: +m[2]! };
    };
    const row = (r: string, kind: string) => ({ name: text(pick(r, new RegExp(`class="${kind}-name data-name">([\\s\\S]*?)</div>`), `${kind} name`)), status: ICON_STATUS[icon(r, `${kind}-icon`) ?? ''] ?? ('unknown' as const) });

    const all = pieces(html, /<div class="conditions-data-row lifts-row">/).map((r) => ({ ...row(r, 'lift'), hours: text(/class="lift-time data-last">([\s\S]*?)<\/div>/.exec(r)?.[1] ?? '') || null }));
    // The scenic gondola ride has its own line. It is the same lift as the gondola, so it is not a lift of its own.
    const lifts = all.filter((l) => !/\bRide\b/.test(l.name)), said = headline('lifts');
    check(openCount(all) === said.open && lifts.length === said.total, `lifts do not add up (${openCount(all)} of ${lifts.length}, page says ${said.open} of ${said.total})`);

    // Terrain parks repeat trails that are already listed.
    const trails = pieces(html, /<h3[^>]*>/).flatMap((part) => {
      const area = text(part.slice(0, part.indexOf('</h3>')));
      return area === 'Terrain Parks' ? [] : pieces(part, /<div class="conditions-data-row trails-row">/).map((r) => ({ ...row(r, 'trail'), area, rating: ICON_RATING[icon(r, 'trail-type') ?? ''] ?? null, groomed: /class="trail-time data-last">(?:(?!<\/div>)[\s\S])*icon-groomed\.svg/.test(r) }));
    });
    const saidTrails = headline('trails');
    check(trails.length > 0 && openCount(trails) === saidTrails.open, `trails do not add up (${openCount(trails)}, page says ${saidTrails.open})`);
    known(lifts); known(trails);
    return {
      reportDay, updatedText, updatedAt: zonedTime(reportDay, (+t[1]! % 12) + (t[3] === 'P' ? 12 : 0), +t[2]!, this.tz),
      lifts: { open: openCount(lifts), total: lifts.length, list: lifts },
      trails: { open: openCount(trails), total: saidTrails.total, groomed: trails.filter((x) => isOpen(x.status) && x.groomed).length, unit: 'trail', list: trails },
    };
  },
};

const WORD_STATUS: Record<string, OpenStatus> = { open: 'open', marginal: 'marginal', closed: 'closed', groomed: 'open', groomedam: 'open', groomedpm: 'open', 'on hold': 'hold', hold: 'hold', standby: 'hold', delayed: 'hold' };
const COLOR_RATING: Record<string, TrailRating> = { green: 'easier', blue: 'more', black: 'most', 'double black': 'expert' };

export const revelstoke: SiteReader = {
  sourceName: 'Revelstoke', url: 'https://www.revelstokemountainresort.com/mountain/conditions/lifts-grooming/', tz: 'America/Vancouver',
  parse(html) {
    const updatedText = text(pick(html, /class="lifts-runs__timestamp">([\s\S]*?)<\/p>/, 'update time'));
    // No zone on the page, and it is not clear whether this is local time, so it is passed on as written.
    const reportDay = pick(updatedText, /^(\d{4}-\d\d-\d\d) \d\d:\d\d:\d\d$/, 'readable update time');
    const status = (words: string) => WORD_STATUS[words.toLowerCase()] ?? ('unknown' as const);
    const lifts: { name: string; status: OpenStatus; hours: null }[] = [], trails: OpenReport['trails']['list'] = [];
    for (const part of pieces(html, /<div class="lifts-runs__header">/)) {
      const area = text(pick(part, /<h2[^>]*>([\s\S]*?)<\/h2>/, 'section name')), end = part.indexOf('</table>');
      check(end > 0, `no table under ${area}`);
      const head = part.slice(0, part.indexOf('<table')), lift = /class="lift-status[\s\S]*?class="status-text">([\s\S]*?)<\/span>/.exec(head)?.[1];
      if (lift !== undefined) lifts.push({ name: area, status: status(text(lift)), hours: null });
      for (const r of pieces(part.slice(0, end), /<tr[^>]*>/)) {
        if (!/class="run-name"/.test(r)) continue;
        const words = text(pick(r, /class="run-info">[\s\S]*?class="status-text">([\s\S]*?)<\/td>/, 'run status'));
        trails.push({
          name: text(pick(r, /class="run-name">([\s\S]*?)<\/td>/, 'run name')), area, status: status(words), groomed: /^groomed/i.test(words),
          rating: COLOR_RATING[text(/class="u-hide-visual">([\s\S]*?)<\/span>/.exec(r)?.[1] ?? '').toLowerCase()] ?? null,
        });
      }
    }
    check(lifts.length > 0 && trails.length > 0, 'no lifts or runs');
    known(lifts); known(trails);
    return {
      reportDay, updatedText, updatedAt: null,
      // The page leaves out the gondola and the carpets, so there is no total.
      lifts: { open: openCount(lifts), total: null, list: lifts },
      trails: { open: openCount(trails), total: null, groomed: trails.filter((x) => x.groomed).length, unit: 'section', list: trails },
    };
  },
};

/** By resort key, because OpenSkiMap ids change. */
export const SITE_READERS: Record<string, SiteReader> = { 'way/475720359': revelstoke };

export class ReadError extends Error {}
/** The site turned us away. It is not asked again that day, and never in another guise. */
export class RefusedError extends ReadError {}
/** One polite visit: a single request, no retry, and nothing that hides what we are. A page that cannot be understood is a ReadError. */
export async function readSite(reader: SiteReader, now: number): Promise<OpenReport> {
  const res = await fetch(reader.url, { headers: { 'user-agent': 'ski-status-reader/1.0', accept: 'text/html' }, signal: AbortSignal.timeout(30_000) });
  if ([401, 403, 429, 451].includes(res.status)) throw new RefusedError(`HTTP ${res.status}`);
  if (res.status === 404 || res.status === 410) throw new ReadError(`HTTP ${res.status}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  if (new URL(res.url).pathname !== new URL(reader.url).pathname) throw new ReadError(`Page moved to ${res.url}`);
  return parseSite(reader, await res.text(), now);
}
export function parseSite(reader: SiteReader, html: string, now: number): OpenReport {
  try { return OpenReport.parse({ sourceName: reader.sourceName, url: reader.url, readAt: new Date(now).toISOString(), ...reader.parse(html) }); }
  catch (e) { throw new ReadError(e instanceof Error ? e.message.slice(0, 300) : String(e)); }
}
