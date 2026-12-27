import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';
import { sleep } from '../http.ts';

/** Heights in meters on a square grid. Row 0 is the south edge, column 0 the west edge, `cell` meters apart, centered on `center`. */
export interface Ground { z: Float32Array; n: number; cell: number; center: [number, number] }

const EARTH = 40_075_016.7, PX = 512;
export const rad = (deg: number) => (deg * Math.PI) / 180;
/** Meters east and north of a point. Good to a few meters over the size of a resort. */
export const eastNorth = ([lon, lat]: readonly [number, number], [lon0, lat0]: readonly [number, number]): [number, number] => [(lon - lon0) * 111_320 * Math.cos(rad(lat0)), (lat - lat0) * 110_950];

/** One elevation tile, kept on disk because the ground does not change. Throws when it cannot be had: a hole would be drawn as a cliff. */
async function tile(z: number, x: number, y: number, cache: string): Promise<Float32Array> {
  const file = `${cache}/${z}_${x}_${y}.webp`;
  if (!existsSync(file)) {
    for (let i = 0; ; i++) {
      try {
        const res = await fetch(`https://tiles.mapterhorn.com/${z}/${x}/${y}.webp`, { signal: AbortSignal.timeout(60_000) });
        if (!res.ok) throw new Error(`Elevation tile ${z}/${x}/${y}: HTTP ${res.status}`);
        mkdirSync(cache, { recursive: true });
        // Each drawing thread writes its own name first: two resorts can share a tile.
        const tmp = `${file}.${process.pid}-${Math.random().toString(36).slice(2)}`;
        writeFileSync(tmp, new Uint8Array(await res.arrayBuffer()));
        renameSync(tmp, file);
        break;
      } catch (e) { if (i >= 3) throw e; await sleep(1000 * 2 ** i); }
    }
  }
  const { data, info } = await sharp(readFileSync(file)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  if (info.width !== PX || info.height !== PX) throw new Error(`Elevation tile ${z}/${x}/${y} is ${info.width} px wide`);
  const out = new Float32Array(PX * PX);
  for (let i = 0; i < out.length; i++) out[i] = data[i * 3]! * 256 + data[i * 3 + 1]! + data[i * 3 + 2]! / 256 - 32768;
  return out;
}

/** The ground within `radius` meters of a point. Elevation © Mapterhorn. */
export async function ground(center: [number, number], radius: number, zoom: number, cache: string): Promise<Ground> {
  const [lon, lat] = center, tiles = 2 ** zoom, perTile = (EARTH * Math.cos(rad(lat))) / tiles, cell = perTile / PX;
  const fx = ((lon + 180) / 360) * tiles, fy = ((1 - Math.asinh(Math.tan(rad(lat))) / Math.PI) / 2) * tiles;
  const half = Math.floor(radius / cell), n = half * 2, px = Math.floor(fx * PX) - half, py = Math.floor(fy * PX) - half;
  const z = new Float32Array(n * n), jobs: [number, number][] = [];
  for (let y = Math.floor(py / PX); y <= Math.floor((py + n - 1) / PX); y++) for (let x = Math.floor(px / PX); x <= Math.floor((px + n - 1) / PX); x++) jobs.push([x, y]);
  await Promise.all(Array.from({ length: 6 }, async () => {
    for (let job = jobs.pop(); job; job = jobs.pop()) {
      const [tx, ty] = job, t = await tile(zoom, tx, ty, cache);
      const x0 = Math.max(px, tx * PX), x1 = Math.min(px + n, (tx + 1) * PX);
      for (let y = Math.max(py, ty * PX); y < Math.min(py + n, (ty + 1) * PX); y++) {
        const from = (y - ty * PX) * PX - tx * PX;
        z.set(t.subarray(from + x0, from + x1), (n - 1 - (y - py)) * n + x0 - px);
      }
    }
  }));
  return { z, n, cell, center };
}
