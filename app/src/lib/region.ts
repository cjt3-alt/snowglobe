import type { ResortIndex } from '@snowglobe/shared';
import { MAJORS } from '../marks/majors.ts';

/** Eight ski regions. The sky of a resort's picture and mark is its region's color, and that is the only thing the color means. */
export const REGIONS = {
  sierra: { name: 'Sierra Nevada', sky: '#F2BE4B' },
  coast: { name: 'Cascades and Coast', sky: '#8FC1A3' },
  wasatch: { name: 'Wasatch', sky: '#F0A995' },
  north: { name: 'Northern Rockies', sky: '#A9B8E6' },
  colorado: { name: 'Colorado and New Mexico', sky: '#6FC3C4' },
  canada: { name: 'Canadian Rockies and interior', sky: '#E3B0D0' },
  east: { name: 'Northeast and Quebec', sky: '#E0716A' },
  midwest: { name: 'Midwest and Mid-Atlantic', sky: '#CFC7A6' },
} as const;
export type Region = keyof typeof REGIONS;

const STATES: Record<Region, string[]> = {
  sierra: ['California', 'Nevada'],
  coast: ['Washington', 'Oregon', 'Alaska', 'Yukon'],
  wasatch: ['Utah'],
  north: ['Idaho', 'Montana', 'Wyoming'],
  colorado: ['Colorado', 'New Mexico', 'Arizona'],
  canada: ['Alberta', 'British Columbia', 'Saskatchewan', 'Manitoba'],
  east: ['Maine', 'New Hampshire', 'Vermont', 'Massachusetts', 'Rhode Island', 'Connecticut', 'New York', 'Quebec', 'New Brunswick', 'Nova Scotia', 'Prince Edward Island', 'Newfoundland and Labrador'],
  midwest: [],
};
export function regionOf(r: Pick<ResortIndex, 'slug' | 'region' | 'center'>): Region {
  const major = MAJORS[r.slug];
  if (major) return major.region;
  // The coast range ends about here. Everything east of it is the interior.
  if (r.region === 'British Columbia' && r.center[0] < -121) return 'coast';
  return (Object.keys(STATES) as Region[]).find((k) => STATES[k].includes(r.region ?? '')) ?? 'midwest';
}
/** "Alta", not "Alta Ski Area", where people say so. The map sometimes holds two names, "A;B". */
export const nameOf = (r: Pick<ResortIndex, 'slug' | 'name'>) => MAJORS[r.slug]?.name ?? r.name.split(';')[0]!;

/** The site covers the United States and Canada for now. Files from before the switch still hold the rest. */
export const covered = (r: Pick<ResortIndex, 'country'>) => r.country === 'US' || r.country === 'CA';
/** An address like /r/niseko-united-jp-01 belongs to a resort that is parked, not to a mistake. */
export const parkedAddress = (slug: string) => { const c = /-([a-z]{2})(?:-[a-z0-9]{1,3})?$/.exec(slug)?.[1]; return !!c && c !== 'us' && c !== 'ca'; };
