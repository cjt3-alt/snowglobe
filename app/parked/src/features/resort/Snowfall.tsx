import { useEffect, useRef, useState } from 'react';
import { loadDetail } from '../../../../src/lib/data.ts';
import { drawFlakes } from '../../lib/flakes.ts';
import { useMedia } from '../../lib/media.ts';
import { snowingAt } from '../../lib/weather.ts';
import { FLIGHT_MS } from '../../map/flight.ts';

/** Light snow over the mountain, only while the latest weather there says snow. Starts after landing. */
export function Snowfall({ slug }: { slug: string }) {
  const still = useMedia('(prefers-reduced-motion: reduce)'), [on, setOn] = useState(false);
  useEffect(() => {
    let live = true;
    const landed = new Promise((d) => setTimeout(d, FLIGHT_MS + 300));
    void Promise.all([loadDetail(slug), landed]).then(([d]) => { if (live && d && snowingAt(d)) setOn(true); });
    return () => { live = false; };
  }, [slug]);
  return on && !still ? <Falling tooSlow={() => setOn(false)} /> : null;
}

function Falling({ tooSlow }: { tooSlow: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!, g = c.getContext('2d')!, dpr = Math.min(devicePixelRatio, 1.5);
    let w = 0, h = 0, raf = 0, before = 0, frames = 0, since = 0, slow = 0;
    const size = () => { w = c.clientWidth; h = c.clientHeight; c.width = w * dpr; c.height = h * dpr; };
    size();
    const flakes = Array.from({ length: Math.min(150, Math.round((w * h) / 5000)) }, () => { const near = Math.random(); return { x: Math.random(), y: Math.random(), r: 1 + near * 1.6, fall: 28 + near * 34, sway: Math.random() * 7 }; });
    const draw = (t: number) => {
      const dt = before ? Math.min(0.1, (t - before) / 1000) : 0;
      before = t;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, w, h);
      drawFlakes(g, flakes.map((f) => {
        f.y = (f.y + (f.fall * dt) / h) % 1;
        f.x = (f.x + (9 * dt) / w) % 1;
        return [f.x * w + Math.sin(t / 1400 + f.sway) * 9, f.y * (h + 10) - 5, f.r] as const;
      }), 0.6);
      // Snow is the first thing to go on a slow device: under 30 frames a second, two checks running, not counting the first seconds while the terrain loads.
      frames++;
      if (!since) since = t + 3000;
      if (t < since) frames = 0;
      else if (t - since > 2000) { slow = (frames * 1000) / (t - since) < 30 ? slow + 1 : 0; since = t; frames = 0; if (slow > 1) { tooSlow(); return; } }
      raf = requestAnimationFrame(draw);
    };
    const visible = () => { cancelAnimationFrame(raf); before = since = 0; if (!document.hidden) raf = requestAnimationFrame(draw); };
    visible();
    addEventListener('resize', size);
    document.addEventListener('visibilitychange', visible);
    return () => { cancelAnimationFrame(raf); removeEventListener('resize', size); document.removeEventListener('visibilitychange', visible); };
  }, []);
  return <canvas ref={ref} className="snowfall" aria-hidden="true" />;
}
