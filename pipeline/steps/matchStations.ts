import type { ResortIndex } from '@snowglobe/shared';
import type { Station } from '../sources/snotel.ts';

export function distanceKm(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const r = Math.PI / 180, dLat = (bLat - aLat) * r, dLng = (bLng - aLng) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(aLat * r) * Math.cos(bLat * r) * Math.sin(dLng / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}
export interface StationMatch { triplet: string; name: string; distanceKm: number; elevationM: number }
/** Station triplet to force, or null to say "none of these is right". */
export type StationOverrides = Record<string, string | null>;

export function matchStation(r: ResortIndex, stations: Station[], ov: StationOverrides = {}): StationMatch | null {
  const forced = ov[r.key];
  if (forced === null) return null;
  const best = stations
    .map((s) => ({ s, d: distanceKm(r.center[1], r.center[0], s.lat, s.lng) }))
    .filter(({ s, d }) => forced ? s.triplet === forced : d <= 10 && s.elevationM >= r.minM - 150 && s.elevationM <= r.maxM + 150)
    .sort((a, b) => a.d - b.d)[0];
  return best ? { triplet: best.s.triplet, name: best.s.name, distanceKm: +best.d.toFixed(1), elevationM: Math.round(best.s.elevationM) } : null;
}
