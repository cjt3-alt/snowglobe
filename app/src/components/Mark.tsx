import type { ResortIndex } from '@snowglobe/shared';
import { regionOf, REGIONS } from '../lib/region.ts';

const DRAWN = import.meta.glob<string>('../marks/*.svg', { query: '?url&no-inline', import: 'default', eager: true });
/** Our own mark for a resort, never its logo. The rest get a plain square in their region's color. Always shown beside the name. */
export function Mark({ resort, size }: { resort: Pick<ResortIndex, 'slug' | 'region' | 'center'>; size: number }) {
  const src = DRAWN[`../marks/${resort.slug}-${size >= 100 ? 'fine' : 'bold'}.svg`];
  return src ? <img className="mark" src={src} width={size} height={size} alt="" loading="lazy" /> : <span className="mark" style={{ width: size, height: size, background: REGIONS[regionOf(resort)].sky }} />;
}
