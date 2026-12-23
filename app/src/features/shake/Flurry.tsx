import { useEffect, useRef } from 'react';
import { FLURRY_MS } from './shake.ts';

const FLAKES = 320;
/** Snow stirred up inside the glass, then settling. Fills the circle it is put in, and works in shares of its radius. */
export function Flurry() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!, g = c.getContext('2d')!, size = c.clientWidth, dpr = Math.min(devicePixelRatio, 2), R = size / 2;
    c.width = c.height = Math.min(2048, size * dpr);
    const scale = c.width / size, px = Math.max(0.8, R / 300);
    const flakes = Array.from({ length: FLAKES }, () => {
      const a = Math.random() * 2 * Math.PI, r = Math.sqrt(Math.random()) * 0.97, turn = 2.4 + Math.random() * 3.2;
      return { x: Math.cos(a) * r, y: Math.sin(a) * r, turn, up: Math.random() * 0.9, r: (1 + Math.random() * 1.9) * px };
    });
    let raf = 0, start = 0, before = 0;
    const draw = (t: number) => {
      start ||= t;
      const age = (t - start) / FLURRY_MS, dt = Math.min(0.05, (t - (before || t)) / 1000);
      before = t;
      const calm = Math.exp(-2.6 * age), fade = Math.min(1, age * 8, Math.max(0, (1.6 - age) * 3));
      g.setTransform(scale, 0, 0, scale, c.width / 2, c.height / 2);
      g.clearRect(-R, -R, size, size);
      g.globalAlpha = fade;
      const spots = flakes.map((f) => {
        const w = f.turn * calm;
        f.x += -f.y * w * dt + Math.sin(t / 260 + f.turn * 9) * 0.05 * dt;
        f.y += f.x * w * dt + (0.5 * (1 - calm) - f.up * calm * calm) * dt;
        const d = Math.hypot(f.x, f.y);
        if (d > 0.97) { f.x *= 0.97 / d; f.y *= 0.97 / d; }
        return [f.x * R, f.y * R, f.r] as const;
      });
      // A blue edge first, so white flakes show against pale land.
      for (const [color, grow] of [['#8FAFC4', 0.7 * px], ['#FFFFFF', 0]] as const) {
        g.fillStyle = color;
        g.beginPath();
        for (const [x, y, r] of spots) { g.moveTo(x + r + grow, y); g.arc(x, y, r + grow, 0, 7); }
        g.fill();
      }
      if (age < 1.6) raf = requestAnimationFrame(draw);
      else c.width = c.height = 0;
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);
  return <canvas ref={ref} className="flurry" aria-hidden="true" />;
}
