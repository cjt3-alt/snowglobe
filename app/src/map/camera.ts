import type { Map } from 'maplibre-gl';

const SOUTH = /^(Australia|Antarctica)\/|Auckland|Santiago|Punta_Arenas|Buenos_Aires|Argentina|Johannesburg|Montevideo|Sao_Paulo/;
/** The user's side of the planet, from the clock. No location prompt. */
export function homeCenter(): [number, number] {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? '';
  const winter = new Date(new Date().getFullYear(), SOUTH.test(zone) ? 6 : 0, 1);
  return [-winter.getTimezoneOffset() / 4, SOUTH.test(zone) ? -32 : 38];
}

/** Apparent globe radius in px. MapLibre's camera sits 1.5 screen heights back at its default field of view. */
export function globeRadius(zoom: number, lat: number, height: number): number {
  const R = (512 * 2 ** zoom) / (2 * Math.PI) / Math.cos((lat * Math.PI) / 180), d = 1.5 * height;
  return (d * R) / Math.sqrt(d * d + 2 * d * R);
}
export function zoomForRadius(target: number, lat: number, height: number): number {
  let lo = -3, hi = 6;
  for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (globeRadius(m, lat, height) < target) lo = m; else hi = m; }
  return lo;
}

export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Slow spin until the first interaction, then never again. */
export function startRotation(map: Map): () => void {
  if (reducedMotion()) return () => {};
  let raf = 0, last = 0;
  const events = ['pointerdown', 'wheel', 'keydown', 'touchstart'] as const;
  const stop = () => { cancelAnimationFrame(raf); events.forEach((e) => window.removeEventListener(e, stop, true)); };
  const step = (t: number) => {
    const dt = last ? Math.min(t - last, 100) : 0;
    last = t;
    const c = map.getCenter();
    map.jumpTo({ center: [c.lng + dt * 0.003, c.lat] });
    raf = requestAnimationFrame(step);
  };
  events.forEach((e) => window.addEventListener(e, stop, { capture: true, passive: true }));
  raf = requestAnimationFrame(step);
  return stop;
}
