import { rad } from './elevation.ts';
import { blur, look, sample, type Camera, type Land } from './view.ts';

/** What each pixel is printed with. */
export const SKY = 0, SNOW = 1, SHADE = 2, INK = 3, FAR_SNOW = 4, FAR_INK = 5;
export const COLORS: Record<number, [number, number, number]> = { [SNOW]: [0xf6, 0xfa, 0xfa], [SHADE]: [0xa3, 0xc8, 0xda], [INK]: [0x14, 0x30, 0x3b], [FAR_SNOW]: [0xdc, 0xe9, 0xee], [FAR_INK]: [0x7f, 0xa9, 0xbd] };

/** The same numbers every time, so a resort's picture does not change when it is drawn again. */
function noise(seed: number) {
  let a = seed;
  const next = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return () => Math.sqrt(-2 * Math.log(next() + 1e-12)) * Math.cos(2 * Math.PI * next());
}

/**
 * Cuts the view like a woodblock: strokes run down the fall line, thick where the slope faces away from the light and gone where it
 * faces it. `light` is the compass direction the light comes from. Ground beyond `far` meters is printed pale.
 */
export function print(l: Land, c: Camera, o: { light: number; far: number; grain: number }): { pixels: Uint8Array; ahead: Float32Array } {
  const { w, h } = c, size = w * h, { ahead } = look(l, c);
  const vx = new Float32Array(size), vy = new Float32Array(size), lit = new Float32Array(size);
  const sun = [Math.sin(rad(o.light)) * Math.cos(rad(38)), Math.cos(rad(o.light)) * Math.cos(rad(38)), Math.sin(rad(38))] as const;
  for (let r = 0, k = 0; r < h; r++) for (let q = 0; q < w; q++, k++) {
    const t = ahead[k]!;
    if (!t) continue;
    const s = (q + 0.5 - w / 2) / c.f, x = c.x + t * (c.ahead[0] + s * c.right[0]), y = c.y + t * (c.ahead[1] + s * c.right[1]);
    const gx = sample(l.gx, l.n, l.cell, x, y) ?? 0, gy = sample(l.gy, l.n, l.cell, x, y) ?? 0, m = Math.hypot(gx, gy) + 1e-3;
    lit[k] = (-gx * sun[0] - gy * sun[1] + sun[2]) / Math.sqrt(m * m + 1);
    // One step down the hill, as it looks in the picture.
    const across = -(gx * c.right[0] + gy * c.right[1]) / m, on = -(gx * c.ahead[0] + gy * c.ahead[1]) / m;
    const du = across - s * on, dv = m - ((c.horizon - r - 0.5) / c.f) * -on, len = Math.hypot(du, dv) + 1e-6;
    vx[k] = du / len; vy[k] = dv / len;
  }
  const sx = blur(vx, w, h, 3), sy = blur(vy, w, h, 3), random = noise(7), dots = blur(Float32Array.from({ length: size }, random), w, h, o.grain), run = new Float32Array(size);
  const STEPS = 22;
  for (let k = 0; k < size; k++) {
    if (!ahead[k]) continue;
    let sum = dots[k]!;
    for (const way of [1.6, -1.6]) {
      let x = k % w, y = (k / w) | 0;
      for (let i = 0; i < STEPS; i++) {
        const at = (y + 0.5 | 0) * w + (x + 0.5 | 0), a = sx[at]!, b = sy[at]!, n = Math.hypot(a, b) + 1e-4;
        x = Math.min(w - 2, Math.max(0, x + (way * a) / n)); y = Math.min(h - 2, Math.max(0, y + (way * b) / n));
        sum += dots[(y + 0.5 | 0) * w + (x + 0.5 | 0)]! * (1 - i / STEPS);
      }
    }
    run[k] = sum;
  }
  // Rank the strokes from 0 to 1, so "darker" means the same share of ink at every resort.
  const some = new Float32Array(Math.ceil(size / 7)); let count = 0;
  for (let k = 0; k < size; k += 7) if (ahead[k]) some[count++] = run[k]!;
  const sorted = some.subarray(0, count).sort(), rank = (v: number) => { let a = 0, b = count; while (a < b) { const m = (a + b) >> 1; if (sorted[m]! < v) a = m + 1; else b = m; } return a / count; };
  const pixels = new Uint8Array(size);
  for (let k = 0; k < size; k++) {
    const t = ahead[k]!;
    if (!t) continue;
    const bare = Math.min(1, Math.max(0, (lit[k]! - 0.05) / 0.72)) * 1.6, v = rank(run[k]!), ink = v > bare;
    pixels[k] = t > o.far ? (ink ? FAR_INK : FAR_SNOW) : ink ? INK : v > Math.min(1, Math.max(0, bare - 0.42)) ? SHADE : SNOW;
  }
  // The key line along the ridge.
  for (let q = 0; q < w; q++) for (let r = 0; r < h; r++) if (pixels[r * w + q]) { for (let i = 0; i < 3 && r + i < h; i++) pixels[(r + i) * w + q] = INK; break; }
  return { pixels, ahead };
}
