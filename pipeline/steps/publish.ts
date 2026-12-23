import { existsSync, mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { rename, writeFile } from 'node:fs/promises';
import { sleep } from '../http.ts';
import { dirname } from 'node:path';

/** Windows refuses a swap for a moment while a reader or virus scanner has the file open. */
const busy = (e: unknown) => ['EPERM', 'EBUSY', 'EACCES'].includes((e as NodeJS.ErrnoException).code ?? '');

/** Write to a temporary name, then swap, so readers never see half a file. */
export function writeAtomic(path: string, data: unknown, pretty = false): number {
  const json = JSON.stringify(data, null, pretty ? 1 : undefined);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(`${path}.tmp`, json);
  for (let i = 0; ; i++) {
    try { renameSync(`${path}.tmp`, path); break; } catch (e) { if (!busy(e) || i >= 20) throw e; Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 100); }
  }
  return json.length;
}
/** Same guarantee for thousands of small files, 32 at a time. Returns each file's size. */
export async function writeAllAtomic(dir: string, files: [name: string, data: unknown][]): Promise<number[]> {
  mkdirSync(dir, { recursive: true });
  const sizes: number[] = [];
  let next = 0;
  await Promise.all(Array.from({ length: 32 }, async () => {
    for (let i = next++; i < files.length; i = next++) {
      const [name, data] = files[i]!, json = JSON.stringify(data), path = `${dir}/${name}`;
      await writeFile(`${path}.tmp`, json);
      for (let t = 0; ; t++) {
        try { await rename(`${path}.tmp`, path); break; } catch (e) { if (!busy(e) || t >= 20) throw e; await sleep(100); }
      }
      sizes[i] = json.length;
    }
  }));
  return sizes;
}

/** Under 90% coverage keeps the previous file. */
export function publishSnow(path: string, data: unknown, succeeded: number, attempted: number): boolean {
  if (succeeded < attempted * 0.9 || attempted === 0) {
    console.error(`Covered ${succeeded}/${attempted}. Under 90%, so ${existsSync(path) ? 'the previous file is kept' : 'nothing was published'}.`);
    return false;
  }
  writeAtomic(path, data);
  return true;
}
