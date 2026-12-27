import { inToCm, type ResortIndex, type SnowSummary } from '@snowglobe/shared';
import { leaders } from './leaderboard.ts';

const ENOUGH = inToCm(6);
/** Where a shake can land: anywhere with 6 in or more in the last 72 hours, or the top 20 if nowhere has that much. */
export function landings(resorts: ResortIndex[], snow: Map<string, SnowSummary>): ResortIndex[] {
  const deep = resorts.filter((r) => (snow.get(r.key)?.new72.value ?? 0) >= ENOUGH);
  return deep.length ? deep : leaders(resorts, snow, 'new72').rows.map((x) => x.resort);
}
/** Random, but not the same one twice in a row unless it is the only one. */
export function pickLanding(list: ResortIndex[], last: string | null, random = Math.random): ResortIndex | null {
  const fresh = list.length > 1 ? list.filter((r) => r.key !== last) : list;
  return fresh[Math.floor(random() * fresh.length)] ?? null;
}

type V = [number, number, number];
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** Feed it accelerometer samples (m/s², gravity included). True once the phone has been thrown back and forth: three hard pushes, each against the last, within a second. */
export function shakeDetector() {
  let still: V | null = null, push: V | null = null, hits: number[] = [], quiet = 0;
  return (a: V, ms: number): boolean => {
    still = still ? (still.map((g, i) => g + (a[i]! - g) * 0.08) as V) : a;
    const d = a.map((x, i) => x - still![i]!) as V;
    if (ms < quiet || Math.hypot(...d) < 11 || (push && hits.length && ms - hits.at(-1)! < 1000 && dot(d, push) > 0)) return false;
    push = d;
    hits = [...hits.filter((t) => ms - t < 1000), ms];
    if (hits.length < 3) return false;
    hits = []; push = null; quiet = ms + 3000;
    return true;
  };
}
