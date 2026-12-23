import { AttributionControl, Map, setWorkerUrl } from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import { homeCenter, zoomForRadius } from './camera.ts';
import { style } from './style.ts';

setWorkerUrl(workerUrl);

export function createMap(container: HTMLElement): Map {
  const { clientWidth: w, clientHeight: h } = container, center = homeCenter(), phone = w < 700;
  const map = new Map({
    container, style, center, attributionControl: false, maxPitch: 75, minZoom: -1, dragRotate: true,
    zoom: zoomForRadius(phone ? Math.min(w * 0.47, h * 0.33) : Math.min(w, h) * 0.43, center[1], h),
    locale: { 'Map.Title': 'Globe of ski resorts. Every resort is also in the search box and the snow list' },
    canvasContextAttributes: { antialias: true },
  });
  if (phone) map.setPadding({ top: 40, bottom: 230, left: 0, right: 0 });
  map.addControl(new AttributionControl({ compact: phone }), 'bottom-right');
  // On a phone the credits start folded behind the "i" button, clear of the title.
  if (phone) {
    // The control opens itself as each source reports its credits, so keep folding until everything has loaded.
    const fold = () => container.querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show');
    map.on('sourcedata', fold);
    map.once('load', () => { fold(); map.off('sourcedata', fold); });
  }
  return map;
}
