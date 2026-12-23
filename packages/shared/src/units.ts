/** Everything is metric internally. These convert at the boundaries only. */
export const mToCm = (m: number) => m * 100;
export const inToCm = (i: number) => i * 2.54;
export const cmToIn = (cm: number) => cm / 2.54;
export const ftToM = (ft: number) => ft * 0.3048;
export const mToFt = (m: number) => m / 0.3048;

export type Units = 'imperial' | 'metric';
export const NO_READING = 'No reading';

/** New snow. Null is never shown as zero, and a trace is never rounded to zero. */
export function formatSnowfall(cm: number | null, units: Units): string {
  if (cm === null) return NO_READING;
  const v = units === 'imperial' ? cmToIn(cm) : cm;
  const u = units === 'imperial' ? 'in' : 'cm';
  if (v > 0 && v < 0.5) return `under 1 ${u}`;
  return `${Math.round(v)} ${u}`;
}

/** Depth. Modeled depth is rounded coarsely (5 in / 10 cm) and prefixed with ~. */
export function formatDepth(cm: number | null, units: Units, modeled: boolean): string {
  if (cm === null) return NO_READING;
  const v = units === 'imperial' ? cmToIn(cm) : cm;
  const u = units === 'imperial' ? 'in' : 'cm';
  if (!modeled) return `${Math.round(v)} ${u}`;
  const step = units === 'imperial' ? 5 : 10;
  const rounded = Math.round(v / step) * step;
  if (rounded === 0 && v > 0) return `under ${step} ${u}`;
  return `~${rounded} ${u}`;
}

export function formatElevation(m: number, units: Units): string {
  return units === 'imperial'
    ? `${Math.round(mToFt(m)).toLocaleString('en-US')} ft`
    : `${Math.round(m).toLocaleString('en-US')} m`;
}

export function formatTemp(c: number | null, units: Units): string {
  if (c === null) return NO_READING;
  const v = Math.round(units === 'imperial' ? c * 1.8 + 32 : c);
  return `${v === 0 ? 0 : v}°${units === 'imperial' ? 'F' : 'C'}`.replace('-', '−');
}
export function formatWind(kmh: number | null, units: Units): string {
  if (kmh === null) return NO_READING;
  return units === 'imperial' ? `${Math.round(kmh / 1.609344)} mph` : `${Math.round(kmh)} km/h`;
}
export function formatDistance(km: number, units: Units): string {
  return units === 'imperial' ? `${(km / 1.609344).toFixed(1)} mi` : `${km.toFixed(1)} km`;
}
