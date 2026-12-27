import { rad, type Ground } from './elevation.ts';

/** Blurs a grid in place of a real Gaussian: three box passes, which is close enough to the eye and quick at any width. */
export function blur(src: Float32Array, w: number, h: number, sigma: number): Float32Array {
  const r = Math.max(1, Math.round((Math.sqrt(4 * sigma * sigma + 1) - 1) / 2));
  let a = src.slice(), b = new Float32Array(src.length);
  const pass = (count: number, len: number, step: number, next: number) => {
    for (let l = 0; l < count; l++) {
      const o = l * next, at = (i: number) => a[o + Math.min(len - 1, Math.max(0, i)) * step]!;
      let sum = 0;
      for (let i = -r; i <= r; i++) sum += at(i);
      for (let i = 0; i < len; i++) { b[o + i * step] = sum / (2 * r + 1); sum += at(i + r + 1) - at(i - r); }
    }
    [a, b] = [b, a];
  };
  for (let i = 0; i < 3; i++) { pass(h, w, 1, w); pass(w, h, w, 1); }
  return a;
}

/** A value between grid points, or null off the grid. */
export function sample(z: Float32Array, n: number, cell: number, x: number, y: number): number | null {
  const u = x / cell + n / 2, v = y / cell + n / 2;
  if (!(u >= 1 && v >= 1 && u < n - 2 && v < n - 2)) return null;
  const i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * n + i;
  return (z[k]! * (1 - a) + z[k + 1]! * a) * (1 - b) + (z[k + n]! * (1 - a) + z[k + n + 1]! * a) * b;
}

/** The ground made ready to look at: heights stretched as painted trail maps do, a little smoothed, with its slopes. */
export interface Land { z: Float32Array; gx: Float32Array; gy: Float32Array; n: number; cell: number; stretch: number }
export function land(g: Ground, stretch: number): Land {
  const { n, cell } = g, z = blur(g.z.map((h) => h * stretch), n, n, 1), soft = blur(z, n, n, 1), gx = new Float32Array(n * n), gy = new Float32Array(n * n);
  for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) {
    const k = j * n + i;
    gx[k] = (soft[k + 1]! - soft[k - 1]!) / (2 * cell);
    gy[k] = (soft[k + n]! - soft[k - n]!) / (2 * cell);
  }
  return { z, gx, gy, n, cell, stretch };
}

/**
 * A camera that looks level and shifts its frame up or down instead of tilting, like an old view camera. Upright things stay
 * upright, and each column of the picture is one straight walk over the ground, which makes drawing quick.
 */
export interface Camera { x: number; y: number; z: number; /** Unit vectors ahead and to the right. */ ahead: [number, number]; right: [number, number]; /** Focal length and horizon, in pixels. */ f: number; horizon: number; w: number; h: number }
export function camera(o: { target: [number, number]; bearing: number; distance: number; z: number; fov: number; w: number; h: number; horizon?: number }): Camera {
  const s = Math.sin(rad(o.bearing)), c = Math.cos(rad(o.bearing));
  return { x: o.target[0] - s * o.distance, y: o.target[1] - c * o.distance, z: o.z, ahead: [s, c], right: [c, -s], f: o.w / 2 / Math.tan(rad(o.fov / 2)), horizon: o.horizon ?? o.h / 2, w: o.w, h: o.h };
}
/** Where a point lands in the picture, and how far ahead it is. */
export function project(c: Camera, x: number, y: number, z: number): { u: number; v: number; ahead: number } {
  const dx = x - c.x, dy = y - c.y, ahead = dx * c.ahead[0] + dy * c.ahead[1];
  return { u: c.w / 2 + (c.f * (dx * c.right[0] + dy * c.right[1])) / ahead, v: c.horizon - (c.f * (z - c.z)) / ahead, ahead };
}

const NEAR = 150, FAR = 40_000;
/** How far ahead the ground is in each pixel (0 for sky), and the top row of the ground in each column. */
export function look(l: Land, c: Camera): { ahead: Float32Array; skyline: Float32Array } {
  const ahead = new Float32Array(c.w * c.h), skyline = new Float32Array(c.w).fill(c.h);
  for (let q = 0; q < c.w; q++) {
    const s = (q + 0.5 - c.w / 2) / c.f, dx = c.ahead[0] + s * c.right[0], dy = c.ahead[1] + s * c.right[1];
    let top = c.h, before = NEAR, vBefore = c.h + 1e4;
    for (let t = NEAR; t < FAR; t += Math.max(l.cell * 0.5, t * 0.0012)) {
      const z = sample(l.z, l.n, l.cell, c.x + dx * t, c.y + dy * t);
      if (z === null) { if (t > NEAR + 3000) break; continue; }
      const v = c.horizon - (c.f * (z - c.z)) / t;
      if (v < top) {
        const from = Math.min(top - 1, c.h - 1), to = Math.max(0, Math.ceil(v - 0.5));
        for (let r = from; r >= to; r--) {
          const k = vBefore > v ? Math.min(1, Math.max(0, (vBefore - (r + 0.5)) / (vBefore - v))) : 1;
          ahead[r * c.w + q] = before + (t - before) * k;
        }
        top = Math.min(top, to);
        skyline[q] = Math.min(skyline[q]!, v);
      }
      before = t; vBefore = v;
      if (top <= 0) break;
    }
  }
  return { ahead, skyline };
}
