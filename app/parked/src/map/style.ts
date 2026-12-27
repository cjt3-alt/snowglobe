import type { StyleSpecification } from 'maplibre-gl';

const name = ['coalesce', ['get', 'name:en'], ['get', 'name_en'], ['get', 'name']] as never;
const TERRAIN = { type: 'raster-dem' as const, tiles: ['https://tiles.mapterhorn.com/{z}/{x}/{y}.webp'], encoding: 'terrarium' as const, tileSize: 512, maxzoom: 12, attribution: '<a href="https://mapterhorn.com/attribution">© Mapterhorn</a>' };

/** A painted trail map: pale stone and snow, blue shadows, quiet water. Dots are the data. */
export const style: StyleSpecification = {
  version: 8,
  projection: { type: 'globe' },
  glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
  sources: {
    tint: TERRAIN,
    shade: { ...TERRAIN, attribution: '' },
    terrain: { ...TERRAIN, attribution: '' },
    osm: { type: 'vector', url: 'https://tiles.openfreemap.org/planet', attribution: '<a href="https://openfreemap.org">OpenFreeMap</a> <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>' },
  },
  layers: [
    { id: 'background', type: 'background', paint: { 'background-color': '#D3D8D1' } },
    {
      id: 'tint', type: 'color-relief', source: 'tint',
      paint: { 'color-relief-color': ['interpolate', ['linear'], ['elevation'], 0, '#BFCAC1', 300, '#CBD2C8', 1000, '#DADCD3', 2000, '#EAEAE4', 3200, '#F6F9FA', 5000, '#FFFFFF'] },
    },
    { id: 'hillshade', type: 'hillshade', source: 'shade', paint: { 'hillshade-shadow-color': '#6F8FA6', 'hillshade-highlight-color': '#FFFFFF', 'hillshade-accent-color': '#A9BFCE', 'hillshade-exaggeration': 0.45, 'hillshade-illumination-direction': 315 } },
    { id: 'water', type: 'fill', source: 'osm', 'source-layer': 'water', paint: { 'fill-color': '#E3EDF2' } },
    { id: 'coast', type: 'line', source: 'osm', 'source-layer': 'water', filter: ['==', ['get', 'class'], 'ocean'], paint: { 'line-color': '#93ABB9', 'line-width': 0.6, 'line-opacity': 0.7 } },
    { id: 'borders', type: 'line', source: 'osm', 'source-layer': 'boundary', filter: ['all', ['==', ['get', 'admin_level'], 2], ['!=', ['get', 'maritime'], 1]], paint: { 'line-color': '#24403A', 'line-opacity': 0.28, 'line-width': ['interpolate', ['linear'], ['zoom'], 1, 0.5, 6, 1.2] } },
    { id: 'states', type: 'line', source: 'osm', 'source-layer': 'boundary', minzoom: 3.5, filter: ['all', ['==', ['get', 'admin_level'], 4], ['!=', ['get', 'maritime'], 1]], paint: { 'line-color': '#24403A', 'line-opacity': 0.16, 'line-width': 0.7, 'line-dasharray': [3, 2] } },
    {
      id: 'countries', type: 'symbol', source: 'osm', 'source-layer': 'place', minzoom: 2.2, maxzoom: 7, filter: ['==', ['get', 'class'], 'country'],
      layout: { 'text-field': name, 'text-font': ['Noto Sans Regular'], 'text-size': ['interpolate', ['linear'], ['zoom'], 2, 11, 6, 16], 'text-max-width': 7, 'symbol-sort-key': ['get', 'rank'] },
      paint: { 'text-color': '#24403A', 'text-halo-color': '#F6F9FA', 'text-halo-width': 1.4 },
    },
    {
      id: 'towns', type: 'symbol', source: 'osm', 'source-layer': 'place', minzoom: 5, filter: ['in', ['get', 'class'], ['literal', ['city', 'town']]],
      layout: { 'text-field': name, 'text-font': ['Noto Sans Regular'], 'text-size': 12, 'symbol-sort-key': ['get', 'rank'] },
      paint: { 'text-color': '#24403A', 'text-halo-color': '#F6F9FA', 'text-halo-width': 1.4 },
    },
  ],
};
