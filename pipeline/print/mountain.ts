import type { LiftGeo, Print, ResortGeo } from '@snowglobe/shared';
import sharp from 'sharp';
import { COLORS, print } from './block.ts';
import { eastNorth, ground } from './elevation.ts';
import { camera, land, look, project, sample, type Camera, type Land } from './view.ts';

/** Two pictures per resort, because a phone's frame is tall and a desktop's is wide. `sky` is where the ridge should sit, `cut` the share of lifts that may run out of the frame. */
export const FRAMES = {
  wide: { w: 1800, h: 984, fov: 58, sky: 0.4, grain: 1.8, labels: 6, cut: 0.08 },
  tall: { w: 840, h: 1120, fov: 40, sky: 0.4, grain: 1.8, labels: 3, cut: 0.2 },
} as const;
/** Thumbnails are this many times smaller. */
const SMALL = 8;
export type Frame = keyof typeof FRAMES;

const carpet = (l: LiftGeo) => /carpet/i.test(l.type) || /carpet/i.test(l.name ?? '');
type Pt = [number, number];
interface Scene { land: Land; lifts: { name: string | null; at: Pt[] }[]; middle: Pt; drop: number; reach: number }

/** Cable cars and chairs run straight between their ends, and are lifted over the ground where the hill bulges. */
function cable(l: Land, line: Pt[]): [number, number, number][] {
  const far = [0]; for (let i = 1; i < line.length; i++) far.push(far[i - 1]! + Math.hypot(line[i]![0] - line[i - 1]![0], line[i]![1] - line[i - 1]![1]));
  const total = far.at(-1)!, N = 48, out: [number, number, number][] = [];
  for (let i = 0, s = 1; i < N; i++) {
    const d = (total * i) / (N - 1);
    while (s < line.length - 1 && far[s]! < d) s++;
    const a = line[s - 1]!, b = line[s]!, k = (d - far[s - 1]!) / Math.max(1e-6, far[s]! - far[s - 1]!), x = a[0] + (b[0] - a[0]) * k, y = a[1] + (b[1] - a[1]) * k;
    out.push([x, y, sample(l.z, l.n, l.cell, x, y) ?? 0]);
  }
  const first = out[0]![2], last = out[N - 1]![2], bulge = out.map((p, i) => Math.max(0, p[2] - (first + ((last - first) * i) / (N - 1))));
  return out.map((p, i) => {
    let sum = 0; for (let j = -4; j <= 4; j++) sum += Math.max(...[-3, 0, 3].map((m) => bulge[Math.min(N - 1, Math.max(0, i + j + m))]!));
    return [p[0], p[1], first + ((last - first) * i) / (N - 1) + sum / 9 + 14 * l.stretch];
  });
}

/** The parts of a line that nothing stands in front of, in pixels. */
function visible(line: [number, number, number][], c: Camera, ahead: Float32Array): Pt[][] {
  const out: Pt[][] = []; let part: Pt[] = [];
  const end = () => { if (part.length > 1) out.push(part); part = []; };
  for (const [x, y, z] of line) {
    const p = project(c, x, y, z), inside = p.ahead > 0 && p.u >= 0 && p.u < c.w && p.v >= 0 && p.v < c.h;
    const front = inside ? ahead[(p.v | 0) * c.w + (p.u | 0)]! : 0;
    if (inside && (!front || p.ahead < front * 1.02 + 60)) part.push([p.u, p.v]); else end();
  }
  end();
  return out;
}

/** Backs away until the lifts fit. `up` is how high to stand, as a share of the distance. */
function stand(s: Scene, frame: Frame, bearing: number, up: number): Camera {
  const F = FRAMES[frame], w = Math.round(F.w / SMALL), h = Math.round(F.h / SMALL), height = (x: number, y: number) => sample(s.land.z, s.land.n, s.land.cell, x, y), base = height(...s.middle) ?? 0;
  const ends = s.lifts.flatMap((l) => [l.at[0]!, l.at.at(-1)!]).map(([x, y]) => [x, y, height(x, y) ?? base] as const);
  for (let distance = Math.max(900, s.reach * 0.9); ; distance *= 1.07) {
    const c = camera({ target: s.middle, bearing, distance, z: 0, fov: F.fov, w, h });
    c.z = Math.max(base + Math.min(distance * up, s.drop * s.land.stretch * (0.55 + (up - 0.13) * 4)), (height(c.x, c.y) ?? base) + 60 * s.land.stretch);
    const ridge = [...look(s.land, c).skyline].map((v) => v - c.horizon).sort((a, b) => a - b);
    // The upper part of the ridge line, so one lone peak may rise above it.
    // Nothing may reach higher than 0.32, because the page slides its words over the sky down to there.
    c.horizon = Math.max(F.sky * h - ridge[Math.floor(w * 0.3)]!, 0.32 * h - ridge[0]!);
    const seen = ends.map(([x, y, z]) => project(c, x, y, z)), share = (test: (p: { u: number; v: number; ahead: number }) => boolean) => seen.filter(test).length / Math.max(1, seen.length);
    if ((share((p) => p.ahead < 200 || p.u < w * 0.03 || p.u > w * 0.97) <= F.cut && share((p) => p.v > h * 0.98) <= F.cut) || distance > 11_000) return c;
  }
}

/** Tries a few places around the hill, on thumbnails, and takes the one that shows the most of the most lifts. A bearing picked by hand is kept. */
export function aim(s: Scene, frame: Frame, bearing: number, fixed: boolean): Camera {
  const F = FRAMES[frame], lines = s.lifts.map((l) => cable(s.land, l.at));
  let best: Camera | null = null, most = -Infinity;
  for (const turn of fixed ? [0] : [0, -20, 20, -40, 40, -60, 60]) for (const up of [0.13, 0.19, 0.26]) {
    const c = stand(s, frame, bearing + turn, up), { ahead } = look(s.land, c);
    // Each lift counts by how much of it shows and, less, by how long it looks. Two hundredths a degree is the price of turning.
    const shown = lines.reduce((n, l) => { const parts = visible(l, c, ahead), len = parts.reduce((m, p) => m + Math.hypot(p.at(-1)![0] - p[0]![0], p.at(-1)![1] - p[0]![1]), 0); return n + (parts.reduce((m, p) => m + p.length, 0) / l.length) * (0.5 + Math.min(1, len / (0.3 * c.h))); }, 0) / Math.max(1, lines.length);
    const score = shown - Math.abs(turn) * 0.002 - (up - 0.13) * 1.2;
    if (score > most) { most = score; best = c; }
  }
  const c = best!;
  return { ...c, f: c.f * SMALL, horizon: c.horizon * SMALL, w: F.w, h: F.h };
}

/** "KT22 Express" is "KT22" on the mountain. */
export const short = (name: string) => name.replace(/\s*[(#].*$/, '').replace(/\b(high[- ]speed|express|detachable|fixed|quad|triple|double|chairlift|chair|lift|six[- ]?pack|six|surface|t-bar|platter|bubble)\b/gi, '').replace(/\s{2,}/g, ' ').replace(/^[\s,-]+|[\s,-]+$/g, '');

/** Names at the top of the longest lifts, where they do not touch each other, the edges or the resort's own name. */
function label(lifts: Print['wide']['lifts'], frame: Frame): Print['wide']['labels'] {
  const F = FRAMES[frame], text = frame === 'wide' ? 0.0068 : 0.0195, tall = frame === 'wide' ? 0.032 : 0.036, taken: { x0: number; x1: number; y: number }[] = [], out: Print['wide']['labels'] = [], used = new Set<string>();
  const size = (l: (typeof lifts)[number]) => l.parts.reduce((n, p) => n + Math.hypot((p.at(-1)![0] - p[0]![0]) * F.w, (p.at(-1)![1] - p[0]![1]) * F.h), 0);
  for (const l of [...lifts].sort((a, b) => size(b) - size(a))) {
    const name = l.name ? short(l.name) : '';
    if (out.length >= F.labels || name.length < 3 || name.length > 18 || /^\d+$/.test(name) || used.has(name)) continue;
    const [x, y] = l.parts.flat().reduce((a, b) => (b[1] < a[1] ? b : a)), half = (name.length * text) / 2;
    const at = { x0: x - half - 0.01, x1: x + half + 0.01, y };
    if (at.x0 < 0.015 || at.x1 > 0.985 || y < F.sky - 0.09 || taken.some((t) => t.x0 < at.x1 && t.x1 > at.x0 && Math.abs(t.y - y) < tall * 1.15)) continue;
    taken.push(at); used.add(name); out.push({ name, x, y });
  }
  return out;
}

export interface Drawn { print: Print; files: Record<Frame, Buffer> }
/** Draws one resort. Null when nothing is mapped there, so there is nothing to point the camera at. */
export async function draw(geo: ResortGeo, o: { cache: string; bearing?: number }): Promise<Drawn | null> {
  const lines = geo.lifts.filter((l) => l.line.length > 1 && !carpet(l)), used = lines.length ? lines : geo.lifts.filter((l) => l.line.length > 1), from = used.length ? used.map((l) => l.line) : geo.runs.map((r) => r.line);
  const pts = from.flat();
  if (!pts.length) return null;
  const mid = (i: 0 | 1) => { const v = pts.map((p) => p[i]).sort((a, b) => a - b); return (v[Math.floor(v.length * 0.04)]! + v[Math.ceil(v.length * 0.96) - 1]!) / 2; };
  const center: Pt = [mid(0), mid(1)], at = from.map((l) => l.map((p) => eastNorth(p, center))), reach = at.flat().map((p) => Math.hypot(...p)).sort((a, b) => a - b)[Math.floor(pts.length * 0.95)]!;
  const g = await ground(center, 14_000, 12, o.cache), high = at.flat().map(([x, y]) => sample(g.z, g.n, g.cell, x, y) ?? 0).sort((a, b) => a - b), drop = Math.max(40, high.at(-1)! - high[0]!);
  // Painted trail maps stretch heights too. Low hills get more, or they would not show at all.
  const scene: Scene = { land: land(g, Math.min(3, Math.max(1.7, 1.7 * (260 / drop) ** 0.6))), lifts: at.map((l, i) => ({ name: used[i]?.name ?? null, at: l })), middle: [0, 0], drop, reach: Math.max(400, reach) };
  const files = {} as Drawn['files'], out = {} as Omit<Print, 'key'>;
  for (const frame of ['wide', 'tall'] as const) {
    const c = aim(scene, frame, o.bearing ?? geo.bearing ?? 0, o.bearing !== undefined), away = Math.hypot(c.x, c.y), { pixels, ahead } = print(scene.land, c, { light: (Math.atan2(c.ahead[0], c.ahead[1]) * 180) / Math.PI + 62, far: away + scene.reach + 2200, grain: FRAMES[frame].grain });
    const rgba = Buffer.alloc(pixels.length * 4);
    pixels.forEach((p, i) => { const k = COLORS[p]; if (k) { rgba[i * 4] = k[0]; rgba[i * 4 + 1] = k[1]; rgba[i * 4 + 2] = k[2]; rgba[i * 4 + 3] = 255; } });
    files[frame] = await sharp(rgba, { raw: { width: c.w, height: c.h, channels: 4 } }).webp({ lossless: true, effort: 6 }).toBuffer();
    const lifts = used.map((l, i) => ({ name: l.name, parts: visible(cable(scene.land, at[i]!), c, ahead).filter((p) => Math.hypot(p.at(-1)![0] - p[0]![0], p.at(-1)![1] - p[0]![1]) > c.w * 0.025).map((p) => thin(p).map(([x, y]): Pt => [+(x / c.w).toFixed(4), +(y / c.h).toFixed(4)])) })).filter((l) => l.parts.length);
    out[frame] = { lifts, labels: label(lifts, frame) };
  }
  return { print: { key: geo.key, ...out }, files };
}

/** Drops points that sit within half a pixel of a straight line. */
function thin(line: Pt[]): Pt[] {
  const [a, b] = [line[0]!, line.at(-1)!], len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  let far = 0, most = 0.7;
  line.forEach((p, i) => { const d = Math.abs((b[0] - a[0]) * (a[1] - p[1]) - (a[0] - p[0]) * (b[1] - a[1])) / len; if (d > most) { most = d; far = i; } });
  return far ? [...thin(line.slice(0, far + 1)).slice(0, -1), ...thin(line.slice(far))] : [a, b];
}
