import type { ResortDetail } from '@snowglobe/shared';

/** WMO codes for falling snow: snowfall, snow grains, snow showers. Not freezing rain, sleet or thunderstorms. */
const SNOW = new Set([71, 73, 75, 77, 85, 86]);
/** Weather older than this is not "now". The same limit as for sensors. */
const NOW_MS = 6 * 3_600_000;
export function snowingAt(d: Pick<ResortDetail, 'mid' | 'summit'>, now = Date.now()): 'mid' | 'summit' | 'both' | null {
  const at = (c: ResortDetail['summit']) => !!c && c.weatherCode !== null && SNOW.has(c.weatherCode) && now - Date.parse(c.observedAt) <= NOW_MS;
  const mid = at(d.mid), summit = at(d.summit);
  return mid && summit ? 'both' : mid ? 'mid' : summit ? 'summit' : null;
}
