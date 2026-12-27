import type { ResortIndex, SnowSummary } from '@snowglobe/shared';
import type { ExpressionSpecification, FilterSpecification, GeoJSONSource, Map } from 'maplibre-gl';
import { NO_DATA, STEPS, WINDOWS, type SnowWindow } from '../lib/scale.ts';

export const DOTS = 'resort-dots';
const ATTR = '<a href="https://openskimap.org">OpenSkiMap</a>, <a href="https://skimap.org">Skimap.org</a>, <a href="https://whosonfirst.org">Who’s On First</a>';

/** A missing value is left out of the properties altogether. It never becomes 0. */
export function toGeoJSON(resorts: ResortIndex[], snow: Map0 | null): GeoJSON.FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: resorts.map((r, id) => {
      const s = snow?.get(r.key), properties: Record<string, number> = { tier: r.tier, lifts: r.lifts };
      if (s) for (const w of WINDOWS) { const v = s[w.id].value; if (v !== null) properties[w.id] = v; }
      return { type: 'Feature', id, geometry: { type: 'Point', coordinates: r.center }, properties };
    }),
  };
}
type Map0 = globalThis.Map<string, SnowSummary>;

const has = (w: SnowWindow): ExpressionSpecification => ['has', w];
const color = (w: SnowWindow): ExpressionSpecification =>
  ['case', has(w), ['step', ['get', w], STEPS[0].color, ...STEPS.slice(1).flatMap((s) => [s.from, s.color])], 'rgba(0,0,0,0)'] as never;
const stroke = (w: SnowWindow): ExpressionSpecification => ['case', has(w), '#F6F9FA', NO_DATA];
const order = (w: SnowWindow): ExpressionSpecification => ['coalesce', ['get', w], -1];

const lifts = ['min', ['sqrt', ['get', 'lifts']], 10];
const radius = ['interpolate', ['linear'], ['zoom'],
  0.5, ['+', 0.8, ['*', 0.24, lifts]],
  2, ['+', 1.4, ['*', 0.42, lifts]],
  4, ['+', 3, ['*', 0.8, lifts]],
  8, ['+', 5, ['*', 1.2, lifts]],
] as never;
const byTier: FilterSpecification = ['any', ['==', ['get', 'tier'], 1], ['all', ['==', ['get', 'tier'], 2], ['>=', ['zoom'], 4]], ['>=', ['zoom'], 6]];

/** Close up, the open resort's own dot would cover its runs. */
export const setOpen = (map: Map, id: number | null) => map.setFilter(DOTS, id === null ? byTier : ['all', byTier, ['any', ['!=', ['id'], id], ['<', ['zoom'], 8]]] as FilterSpecification);

export function addDots(map: Map, data: GeoJSON.FeatureCollection, w: SnowWindow) {
  map.addSource('resorts', { type: 'geojson', data, attribution: ATTR });
  map.addLayer({
    id: DOTS, type: 'circle', source: 'resorts', filter: byTier, maxzoom: 11,
    layout: { 'circle-sort-key': order(w) },
    paint: {
      'circle-color': color(w), 'circle-radius': radius,
      'circle-stroke-color': stroke(w),
      'circle-stroke-width': 1,
      'circle-opacity': 0, 'circle-stroke-opacity': 0,
      'circle-opacity-transition': { duration: 500 }, 'circle-stroke-opacity-transition': { duration: 500 },
      'circle-color-transition': { duration: 0 },
      'circle-pitch-alignment': 'viewport',
    },
  }, 'countries');
  // The pointed-at resort, drawn even when its size keeps it off the globe at this zoom.
  map.addLayer({ id: HOT, type: 'circle', source: 'resorts', filter: ONLY(-1), maxzoom: 11, paint: { 'circle-color': color(w), 'circle-radius': radius, 'circle-stroke-color': '#C8321F', 'circle-stroke-width': 2.5, 'circle-pitch-alignment': 'viewport' } }, 'countries');
}
const HOT = 'resort-hot', ONLY = (id: number): FilterSpecification => ['==', ['id'], id];
export const highlight = (map: Map, id: number | null) => { if (map.getLayer(HOT)) map.setFilter(HOT, ONLY(id ?? -1)); };
export function setWindow(map: Map, w: SnowWindow) {
  map.setPaintProperty(DOTS, 'circle-color', color(w));
  map.setPaintProperty(HOT, 'circle-color', color(w));
  map.setPaintProperty(DOTS, 'circle-stroke-color', stroke(w));
  map.setLayoutProperty(DOTS, 'circle-sort-key', order(w));
}
export function showDots(map: Map, data: GeoJSON.FeatureCollection) {
  (map.getSource('resorts') as GeoJSONSource).setData(data);
  map.setPaintProperty(DOTS, 'circle-opacity', 1);
  map.setPaintProperty(DOTS, 'circle-stroke-opacity', 1);
}
