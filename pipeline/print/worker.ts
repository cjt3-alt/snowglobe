import type { ResortGeo } from '@snowglobe/shared';
import { parentPort } from 'node:worker_threads';
import { draw } from './mountain.ts';

/** One picture job at a time, off the main thread. */
parentPort!.on('message', async (job: { geo: ResortGeo; cache: string; bearing?: number }) => {
  try {
    const d = await draw(job.geo, job);
    parentPort!.postMessage({ print: d?.print ?? null, wide: d?.files.wide, tall: d?.files.tall });
  } catch (e) { parentPort!.postMessage({ error: String((e as Error).message ?? e) }); }
});
