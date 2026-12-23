import type { ResortGeo } from '@snowglobe/shared';
import type { GeoJSONSource, Map } from 'maplibre-gl';
import { runStyle, type Shape } from '../lib/runs.ts';

const EMPTY: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] };
type F = GeoJSON.Feature;
const feature = (geometry: F['geometry'], properties: F['properties']): F => ({ type: 'Feature', geometry, properties });

function sign(shape: Exclude<Shape, null>, color: string) {
  const s = 32, c = document.createElement('canvas');
  c.width = shape === 'double' ? 52 : s; c.height = s;
  const g = c.getContext('2d')!;
  g.fillStyle = color; g.strokeStyle = '#F6F9FA'; g.lineWidth = 3;
  const diamond = (x: number) => { g.beginPath(); g.moveTo(x, 3); g.lineTo(x + 12, 16); g.lineTo(x, 29); g.lineTo(x - 12, 16); g.closePath(); g.stroke(); g.fill(); };
  if (shape === 'circle') { g.beginPath(); g.arc(16, 16, 11, 0, 7); g.stroke(); g.fill(); }
  else if (shape === 'square') { g.strokeRect(6, 6, 20, 20); g.fillRect(6, 6, 20, 20); }
  else if (shape === 'diamond') diamond(16);
  else { diamond(15); diamond(37); }
  return g.getImageData(0, 0, c.width, s);
}

export function addResortLayers(map: Map, before: string) {
  for (const [shape, color] of [['circle', '#1E8A44'], ['square', '#1668B8'], ['diamond', '#12222B'], ['double', '#12222B']] as const) map.addImage(`sign-${shape}`, sign(shape, color), { pixelRatio: 2 });
  map.addSource('runs', { type: 'geojson', data: EMPTY, tolerance: 0.2 });
  map.addSource('lifts', { type: 'geojson', data: EMPTY });
  const wide = (a: number, b: number) => ['interpolate', ['exponential', 1.5], ['zoom'], 10, a, 16, b] as never;
  const round = { 'line-cap': 'round', 'line-join': 'round' } as const;
  map.addLayer({ id: 'run-area', type: 'fill', source: 'runs', filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'fill-color': ['get', 'color'], 'fill-opacity': 0.2 } }, before);
  map.addLayer({ id: 'run-case', type: 'line', source: 'runs', filter: ['==', ['geometry-type'], 'LineString'], layout: round, paint: { 'line-color': '#F6F9FA', 'line-width': wide(2, 9), 'line-opacity': 0.9 } }, before);
  map.addLayer({ id: 'run-line', type: 'line', source: 'runs', filter: ['==', ['geometry-type'], 'LineString'], layout: round, paint: { 'line-color': ['get', 'color'], 'line-width': wide(1.1, 5) } }, before);
  map.addLayer({ id: 'lift-case', type: 'line', source: 'lifts', filter: ['==', ['geometry-type'], 'LineString'], paint: { 'line-color': '#F6F9FA', 'line-width': wide(2.6, 7) } }, before);
  map.addLayer({ id: 'lift-line', type: 'line', source: 'lifts', filter: ['==', ['geometry-type'], 'LineString'], paint: { 'line-color': '#24403A', 'line-width': wide(1.2, 3), 'line-dasharray': [4, 1.2] } }, before);
  map.addLayer({ id: 'lift-end', type: 'circle', source: 'lifts', minzoom: 11, filter: ['==', ['geometry-type'], 'Point'], paint: { 'circle-radius': wide(1.8, 6), 'circle-color': '#F6F9FA', 'circle-stroke-color': '#24403A', 'circle-stroke-width': 1.6 } }, before);
  const label = { 'text-font': ['Noto Sans Regular'], 'text-size': 13, 'symbol-placement': 'line-center' as const };
  map.addLayer({
    id: 'run-name', type: 'symbol', source: 'runs', minzoom: 13, filter: ['has', 'label'],
    layout: { ...label, 'text-field': ['case', ['has', 'sign'], ['format', ['image', ['get', 'sign']], {}, ' ', {}, ['get', 'label'], {}], ['get', 'label']] as never },
    paint: { 'text-color': ['get', 'color'], 'text-halo-color': '#F6F9FA', 'text-halo-width': 1.8 },
  });
  map.addLayer({ id: 'lift-name', type: 'symbol', source: 'lifts', minzoom: 12.5, filter: ['has', 'label'], layout: { ...label, 'text-field': ['get', 'label'] }, paint: { 'text-color': '#24403A', 'text-halo-color': '#F6F9FA', 'text-halo-width': 1.8 } });
}

export function setResortGeo(map: Map, geo: ResortGeo | null) {
  const set = (id: string, features: F[]) => (map.getSource(id) as GeoJSONSource | undefined)?.setData({ type: 'FeatureCollection', features });
  set('runs', (geo?.runs ?? []).map((r) => {
    const s = runStyle(geo!.convention, r.difficulty), label = r.label ? (r.name ?? r.ref) : null;
    return feature(r.area ? { type: 'Polygon', coordinates: [r.line] } : { type: 'LineString', coordinates: r.line }, { color: s.hex, ...(label && !r.area ? { label } : {}), ...(s.shape ? { sign: `sign-${s.shape}` } : {}) });
  }));
  set('lifts', (geo?.lifts ?? []).flatMap((l) => [
    feature({ type: 'LineString', coordinates: l.line }, l.name ? { label: l.name } : {}),
    ...[l.line[0]!, l.line.at(-1)!].map((p) => feature({ type: 'Point', coordinates: p }, {})),
  ]));
}
