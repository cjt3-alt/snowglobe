import type { Convention, LiftGeo, ResortGeo, RunGeo } from '@snowglobe/shared';
import { LiftFeature, readFeatures, RunFeature } from '../sources/openskidata.ts';

type Pt = [number, number];
const M_PER_DEG = 111_320;
const round = (p: number[]): Pt => [+p[0]!.toFixed(5), +p[1]!.toFixed(5)];

/** Douglas-Peucker, about 2 m. Also drops the elevation value. */
export function simplify(line: number[][], toleranceM = 2): Pt[] {
  if (line.length <= 2) return line.map(round);
  const k = Math.cos((line[0]![1]! * Math.PI) / 180);
  const xy = line.map((p) => [p[0]! * k * M_PER_DEG, p[1]! * M_PER_DEG] as Pt);
  const keep = new Set([0, line.length - 1]), stack: Pt[] = [[0, line.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop()!, [ax, ay] = xy[a]!, dx = xy[b]![0] - ax, dy = xy[b]![1] - ay, len2 = dx * dx + dy * dy;
    let far = -1, max = toleranceM;
    for (let i = a + 1; i < b; i++) {
      const px = xy[i]![0] - ax, py = xy[i]![1] - ay, t = len2 ? Math.max(0, Math.min(1, (px * dx + py * dy) / len2)) : 0;
      const d = Math.hypot(px - t * dx, py - t * dy);
      if (d > max) { max = d; far = i; }
    }
    if (far > 0) { keep.add(far); stack.push([a, far], [far, b]); }
  }
  return [...keep].sort((a, b) => a - b).map((i) => round(line[i]!));
}

/** Top-to-bottom vector in meters, scaled by the drop so real descents outweigh flat tracks. */
export function fallVector(line: number[][]): Pt {
  const z = line.filter((p) => p[2] !== undefined);
  if (z.length < 2) return [0, 0];
  const top = z.reduce((a, b) => (b[2]! > a[2]! ? b : a)), low = z.reduce((a, b) => (b[2]! < a[2]! ? b : a));
  const x = (low[0]! - top[0]!) * Math.cos((top[1]! * Math.PI) / 180), y = low[1]! - top[1]!, len = Math.hypot(x, y), drop = top[2]! - low[2]!;
  return len ? [(x / len) * drop, (y / len) * drop] : [0, 0];
}
/** Which way the camera faces when it looks back up the hill. */
export function uphillBearing([x, y]: Pt): number | null {
  return Math.hypot(x, y) < 1 ? null : Math.round((Math.atan2(-x, -y) * 180) / Math.PI + 360) % 360;
}

const length = (l: Pt[]) => l.reduce((n, p, i) => (i ? n + Math.hypot(p[0] - l[i - 1]![0], p[1] - l[i - 1]![1]) : 0), 0);
/** One trail is often several features. Label only its longest piece. */
export function markLabels(runs: RunGeo[]) {
  const best = new Map<string, RunGeo>();
  for (const r of runs) {
    const id = r.name ?? r.ref;
    if (id && (!best.has(id) || length(r.line) > length(best.get(id)!.line))) best.set(id, r);
  }
  for (const r of best.values()) r.label = true;
}

export async function buildGeo(idToKey: Map<string, string>, facts: Map<string, Pick<ResortGeo, 'km' | 'website'>>): Promise<Map<string, ResortGeo>> {
  interface Draft { runs: RunGeo[]; lifts: LiftGeo[]; fall: Pt; conv: Map<Convention, number> }
  const drafts = new Map<string, Draft>([...idToKey.values()].map((k) => [k, { runs: [], lifts: [], fall: [0, 0], conv: new Map() }]));
  const owners = (f: RunFeature | LiftFeature) => [...new Set(f.properties.skiAreas.map((a) => idToKey.get(a.properties.id)))].flatMap((k) => (k ? [drafts.get(k)!] : []));

  await Promise.all([
    (async () => {
      for await (const f of readFeatures('runs', RunFeature, (l) => /"uses":\s*\[[^\]]*"downhill"/.test(l))) {
        const p = f.properties, to = owners(f);
        if (!to.length || p.status !== 'operating' || !p.uses.includes('downhill')) continue;
        const area = f.geometry.type === 'Polygon', raw = f.geometry.type === 'Polygon' ? f.geometry.coordinates[0]! : f.geometry.coordinates;
        const line = simplify(raw), [x, y] = fallVector(raw);
        for (const d of to) {
          d.runs.push({ name: p.name, ref: p.ref, difficulty: p.difficulty, label: false, area, line });
          d.fall[0] += x; d.fall[1] += y;
          d.conv.set(p.difficultyConvention, (d.conv.get(p.difficultyConvention) ?? 0) + 1);
        }
      }
    })(),
    (async () => {
      for await (const f of readFeatures('lifts', LiftFeature)) {
        const p = f.properties, to = owners(f);
        if (!to.length || p.status !== 'operating') continue;
        const lines = f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.coordinates;
        for (const l of lines) for (const d of to) d.lifts.push({ name: p.name ?? p.ref, type: p.liftType, line: simplify(l) });
      }
    })(),
  ]);

  return new Map([...drafts].map(([key, d]) => {
    markLabels(d.runs);
    let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity;
    for (const { line } of [...d.runs, ...d.lifts]) for (const [x, y] of line) { w = Math.min(w, x); e = Math.max(e, x); s = Math.min(s, y); n = Math.max(n, y); }
    const convention = [...d.conv].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'europe';
    return [key, { key, convention, bounds: w === Infinity ? null : [w, s, e, n], bearing: uphillBearing(d.fall), ...facts.get(key)!, runs: d.runs, lifts: d.lifts } satisfies ResortGeo];
  }));
}
