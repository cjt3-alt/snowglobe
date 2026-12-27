import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { Worker } from 'node:worker_threads';
import { ResortGeo, type Print, type ResortIndex } from '@snowglobe/shared';
import { writeAtomic } from './publish.ts';

/** Raise this when the drawing changes, and every picture is drawn again. */
const STYLE = 1;
const read = (p: string) => JSON.parse(readFileSync(p, 'utf8'));
/** What a picture depends on: the lifts (or runs, without lifts), the view and the style. The ground itself does not change. */
export const stamp = (geo: ResortGeo, bearing?: number) =>
  createHash('sha1').update(JSON.stringify([STYLE, bearing ?? geo.bearing, geo.lifts.length ? geo.lifts : geo.runs.map((r) => r.line)])).digest('hex').slice(0, 12);

export interface PrintJob { slug: string; geo: ResortGeo; stamp: string; bearing?: number }
/** The resorts whose picture is missing or out of date, biggest first. `done` is what was drawn before, by slug. */
export function duePrints(resorts: ResortIndex[], dir: string, views: Record<string, number>, done: Record<string, string>): PrintJob[] {
  return [...resorts].sort((a, b) => b.lifts - a.lifts).flatMap((r) => {
    const file = `${dir}geo/${r.slug}.json`;
    if (!existsSync(file)) return [];
    const geo = ResortGeo.parse(read(file)), bearing = views[r.slug], s = stamp(geo, bearing);
    return done[r.slug] === s ? [] : [{ slug: r.slug, geo, stamp: s, ...(bearing === undefined ? {} : { bearing }) }];
  });
}

/**
 * Draws the mountain pictures that are due, a few at a time, until `until`. About 10 seconds each, once per resort.
 * What was drawn is written down after each one, so it can stop anywhere and go on next time. A failure is tried again next time.
 */
export async function drawPrints(o: { resorts: ResortIndex[]; dir: string; views: Record<string, number>; cache: string; until?: number }) {
  const book = `${o.dir}print/drawn.json`, done: Record<string, string> = existsSync(book) ? read(book) : {}, jobs = duePrints(o.resorts, o.dir, o.views, done), due = jobs.length;
  let drawn = 0, empty = 0; const failed: string[] = [];
  if (!due) return { due, drawn, empty, failed };
  mkdirSync(`${o.dir}print`, { recursive: true });
  const put = (name: string, data: Uint8Array) => { writeFileSync(`${o.dir}print/${name}.tmp`, data); renameSync(`${o.dir}print/${name}.tmp`, `${o.dir}print/${name}`); };
  await Promise.all(Array.from({ length: Math.min(due, Math.max(1, Math.floor(availableParallelism() / 2))) }, async () => {
    const worker = new Worker(new URL('../print/worker.ts', import.meta.url));
    try {
      for (let job = jobs.shift(); job && Date.now() < (o.until ?? Infinity); job = jobs.shift()) {
        const { slug, geo, bearing } = job;
        const r = await new Promise<{ error?: string; print?: Print | null; wide?: Uint8Array; tall?: Uint8Array }>((ok, no) => { worker.once('message', (m) => { worker.off('error', no); ok(m); }); worker.once('error', no); worker.postMessage({ geo, bearing, cache: o.cache }); });
        if (r.error) { failed.push(`${slug}: ${r.error}`); continue; }
        if (r.print) { put(`${slug}-wide.webp`, r.wide!); put(`${slug}-tall.webp`, r.tall!); writeAtomic(`${o.dir}print/${slug}.json`, r.print); drawn++; } else empty++;
        done[slug] = job.stamp;
        writeAtomic(book, done);
        if ((drawn + empty) % 25 === 0) console.log(`${drawn + empty} of ${due} mountain pictures`);
      }
    } finally { await worker.terminate(); }
  }));
  return { due, drawn, empty, failed };
}
