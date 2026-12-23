import type { ResortGeo, ResortIndex } from '@snowglobe/shared';
import type { Map, PaddingOptions } from 'maplibre-gl';
import { reducedMotion } from './camera.ts';

export const PITCH = 60, FLIGHT_MS = 3500, TERRAIN_ZOOM = 10.5;
const TERRAIN = { source: 'terrain', exaggeration: 1.2 };

/** Frames the resort in the part of the map the panel does not cover, looking back up the hill. */
export function landing(r: ResortIndex, geo: ResortGeo | null, width: number, height: number) {
  const bearing = geo?.bearing ?? 0;
  if (!geo?.bounds) return { center: r.center, zoom: 13, bearing, pitch: PITCH };
  const [w, s, e, n] = geo.bounds, lat = (s + n) / 2, k = Math.cos((lat * Math.PI) / 180), a = (bearing * Math.PI) / 180;
  const x = (e - w) * 111_320 * k, y = (n - s) * 111_320;
  const across = Math.abs(x * Math.cos(a)) + Math.abs(y * Math.sin(a)), deep = Math.abs(x * Math.sin(a)) + Math.abs(y * Math.cos(a));
  // Meters per pixel that fits both directions. Depth is foreshortened by the pitch.
  const mpp = Math.max(across / (width * 0.88), (deep * Math.cos((PITCH * Math.PI) / 180)) / (height * 0.6), 1);
  return { center: [(w + e) / 2, lat] as [number, number], zoom: Math.min(14.5, Math.log2((78_271.5 * k) / mpp)), bearing, pitch: PITCH };
}

export function createFlight(map: Map) {
  let home: { center: [number, number]; zoom: number; bearing: number; pitch: number; padding: PaddingOptions } | null = null;
  const remember = () => { const c = map.getCenter(); home = { center: [c.lng, c.lat], zoom: map.getZoom(), bearing: map.getBearing(), pitch: map.getPitch(), padding: map.getPadding() }; };
  // Terrain only near the ground: switching it on in the fastest part of the flight (zoom 9) caused the worst stutter.
  // Very large areas land further out than that, so they get it just before landing.
  let terrainAt = TERRAIN_ZOOM, atResort = false;
  map.on('move', () => {
    const near = map.getZoom() >= terrainAt && atResort;
    if (near && !map.getTerrain()) map.setTerrain(TERRAIN);
    else if (!near && map.getTerrain() && map.getZoom() < terrainAt - 0.5) map.setTerrain(null);
  });
  const go = (to: ReturnType<typeof landing>, padding: PaddingOptions, duration: number) => {
    if (reducedMotion()) map.jumpTo({ ...to, padding });
    else map.flyTo({ ...to, padding, duration, essential: true });
  };
  return {
    toResort(r: ResortIndex, geo: ResortGeo | null, padding: PaddingOptions) {
      if (!atResort) remember();
      atResort = true;
      const box = map.getContainer();
      const to = landing(r, geo, box.clientWidth - (padding.left ?? 0) - (padding.right ?? 0), box.clientHeight - (padding.top ?? 0) - (padding.bottom ?? 0));
      terrainAt = Math.min(TERRAIN_ZOOM, to.zoom - 0.3);
      go(to, padding, FLIGHT_MS);
    },
    toGlobe() {
      if (!atResort || !home) return;
      atResort = false;
      const { padding, ...to } = home;
      go(to, padding, 2200);
    },
  };
}
