import type { Map as MapLibre, MapMouseEvent } from 'maplibre-gl';
import { useEffect, useRef, useState } from 'react';
import { here } from '../../../../src/lib/base.ts';
import { loadGeo, warm } from '../../../../src/lib/data.ts';
import { openResort, startsAtHome } from '../../router.ts';
import { globeRadius, startRotation } from '../../map/camera.ts';
import { createMap } from '../../map/createMap.ts';
import { addDots, DOTS, highlight, setOpen, setWindow, showDots, toGeoJSON } from '../../map/dots.ts';
import { createFlight } from '../../map/flight.ts';
import { addResortLayers, setResortGeo } from '../../map/resort.ts';
import { useStore } from '../../store.ts';
import { Snowfall } from '../resort/Snowfall.tsx';
import { Flurry } from '../shake/Flurry.tsx';
import { HoverCard } from './HoverCard.tsx';

export function Globe({ onUnavailable }: { onUnavailable: () => void }) {
  const box = useRef<HTMLDivElement>(null), rim = useRef<HTMLDivElement>(null), shadow = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibre | null>(null), shaking = useStore((s) => s.shaking), slug = useStore((s) => s.slug);
  // The flurry outlives the shake by a moment, so it thins out as the flight begins.
  const [flurry, setFlurry] = useState(0);
  useEffect(() => { if (shaking) setFlurry((n) => n + 1); }, [shaking]);

  useEffect(() => {
    let map: MapLibre;
    try { map = createMap(box.current!); } catch (e) { console.error(e); onUnavailable(); return; }
    mapRef.current = map;
    if (import.meta.env.DEV) Object.assign(window, { map });

    let placed = '';
    const placeRim = () => {
      const { lat } = map.getCenter(), h = map.getContainer().clientHeight, w = map.getContainer().clientWidth;
      const r = globeRadius(map.getZoom(), lat, h), c = map.project(map.getCenter());
      const visible = r < Math.hypot(w, h) * 0.75 && map.getPitch() < 5;
      const next = `${r.toFixed(1)} ${c.x.toFixed(1)} ${c.y.toFixed(1)} ${visible}`;
      if (next === placed) return; // the spin moves the map, not the rim
      placed = next;
      for (const el of [rim.current, shadow.current]) if (el) {
        el.style.opacity = visible ? '1' : '0';
        el.style.width = el.style.height = `${2 * r}px`;
        el.style.transform = `translate(${c.x - r}px, ${c.y - r}px)`;
      }
    };
    placeRim();
    map.on('move', placeRim);
    map.on('resize', placeRim);

    const hover = (id: number | null) => {
      if (id === useStore.getState().hovered) return;
      map.getCanvas().style.cursor = id === null ? '' : 'pointer';
      useStore.setState({ hovered: id });
      const r = id === null ? null : useStore.getState().resorts?.[id];
      if (r) warm(r.slug);
    };
    const pick = (e: MapMouseEvent, pad: number): number | null => {
      if (!map.getLayer(DOTS)) return null;
      const { x, y } = e.point;
      const hits = map.queryRenderedFeatures([[x - pad, y - pad], [x + pad, y + pad]], { layers: [DOTS] });
      let best: number | null = null, dist = Infinity;
      for (const f of hits) {
        const p = map.project((f.geometry as GeoJSON.Point).coordinates as [number, number]), d = Math.hypot(p.x - x, p.y - y);
        if (d < dist) { dist = d; best = f.id as number; }
      }
      return best;
    };
    const touch = matchMedia('(hover: none)').matches;
    if (!touch) map.on('mousemove', (e) => hover(pick(e, 3)));
    map.on('click', (e) => {
      const id = pick(e, touch ? 14 : 4), again = id !== null && id === useStore.getState().hovered;
      hover(id);
      const r = id === null ? null : useStore.getState().resorts?.[id];
      if (r && (!touch || again)) { hover(null); openResort(r.slug); }
    });
    map.on('mouseout', () => { if (!touch) hover(null); });

    const sync = () => {
      const s = useStore.getState();
      if (!s.resorts || !map.getLayer('countries')) return;
      const settled = !!s.snow || s.snowError, data = toGeoJSON(s.resorts, s.snow?.byKey ?? null);
      if (!map.getLayer(DOTS)) { addDots(map, data, s.window); addResortLayers(map, DOTS); }
      if (settled) showDots(map, data);
      route();
    };
    const flight = createFlight(map);
    let shown: string | null = null, opening = here().startsWith('/r/') || startsAtHome();
    const route = () => {
      const { slug, resorts } = useStore.getState();
      if (slug === shown || !resorts || !map.getLayer('run-line')) return;
      // On a page that opens at a resort nothing is warm yet. A short wait on the globe beats landing without knowing which way the slope faces.
      const patience = opening ? 2500 : 600;
      opening = false;
      const r = resorts.find((x) => x.slug === slug);
      shown = slug;
      setOpen(map, r ? resorts.indexOf(r) : null);
      hover(null);
      if (!r) { flight.toGlobe(); return; }
      stop();
      // Usually already warm, so the flight is rarely held.
      const file = loadGeo(r.slug), still = () => shown === r.slug;
      void file.then((g) => { if (still()) setResortGeo(map, g); });
      void Promise.race([file, new Promise<null>((d) => setTimeout(() => d(null), patience))]).then((g) => {
        if (!still()) return;
        const phone = map.getContainer().clientWidth < 700, h = map.getContainer().clientHeight;
        flight.toResort(r, g, phone ? { top: 110, bottom: Math.round(h * 0.45), left: 0, right: 0 } : { top: 0, bottom: 0, left: 0, right: 400 });
      });
    };
    map.on('style.load', sync);
    const unsub = useStore.subscribe((s, p) => {
      if (s.resorts !== p.resorts || s.snow !== p.snow || s.snowError !== p.snowError) sync();
      if (s.slug !== p.slug) route();
      // From the map or from the snow list.
      if (s.hovered !== p.hovered) highlight(map, s.hovered);
      if (s.window !== p.window && map.getLayer(DOTS)) setWindow(map, s.window);
    });
    const stop = startRotation(map);
    return () => { stop(); unsub(); map.remove(); mapRef.current = null; };
  }, [onUnavailable]);

  return (
    <div className={`globe ${shaking ? 'shaken' : ''}`}>
      <div className="globe-shadow" ref={shadow} />
      <div className="globe-map" ref={box} />
      <div className="globe-rim" ref={rim}>{flurry > 0 && (shaking || slug) && <Flurry key={flurry} />}</div>
      {slug && <Snowfall key={slug} slug={slug} />}
      <HoverCard mapRef={mapRef} />
    </div>
  );
}
