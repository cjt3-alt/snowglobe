import tzlookup from '@photostructure/tz-lookup';
import { SeasonFile, type ResortIndex, type SeasonTotal } from '@snowglobe/shared';
import { QuotaError } from '../http.ts';
import { fetchPast, paceMs, pastCost } from '../sources/openmeteo.ts';
import { fetchDaily, fetchStations } from '../sources/snotel.ts';
import { BudgetError, type State } from '../state.ts';
import { modeledDays, type HistoryRow } from './history.ts';

const DAY = 86_400_000, BATCH = 40;
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / DAY);

/** The season counts from November 1. From July to October there is none. `today` is a local date. */
export function seasonStart(today: string): string | null {
  const [y, m] = today.split('-').map(Number) as [number, number];
  return m >= 11 ? `${y}-11-01` : m <= 6 ? `${y - 1}-11-01` : null;
}

/** One resort's season from saved days. Station and modeled days stay apart, and modeled depth is left out. */
export function seasonOf(key: string, rows: HistoryRow[], today: string, stationName: string | null): { file: SeasonFile; total: SeasonTotal } | null {
  const from = seasonStart(today);
  if (!from) return null;
  const days = (kind: HistoryRow['kind']) => rows.filter((r) => r.kind === kind && r.day >= from && r.day < today);
  const station = stationName ? days('station') : [], modeled = days('modeled');
  if (!station.length && !modeled.length) return null;
  const wanted = daysBetween(from, today);
  const total = (list: HistoryRow[], kind: HistoryRow['kind'], sourceName: string): SeasonTotal => {
    const known = list.filter((d) => d.newCm !== null), missing = wanted - known.length;
    return {
      // A total with many days missing would look like a poor season, so it is unknown.
      value: missing > wanted * 0.1 ? null : +known.reduce((n, d) => n + d.newCm!, 0).toFixed(1), kind, sourceName, from,
      observedAt: `${list.at(-1)?.day ?? from}T23:59:59Z`, ...(missing > 0 ? { note: `${missing} of ${wanted} days missing` } : {}),
    };
  };
  const byStation = station.length ? total(station, 'station', stationName!) : null, byModel = total(modeled, 'modeled', 'Open-Meteo');
  return {
    file: SeasonFile.parse({
      key, from,
      station: station.length ? { sourceName: stationName, days: station.map((d) => ({ date: d.day, cm: d.newCm, depthCm: d.depthCm })) } : null,
      modeled: modeled.length ? { sourceName: 'Open-Meteo', days: modeled.map((d) => ({ date: d.day, cm: d.newCm })) } : null,
    }),
    total: byStation && byStation.value !== null ? byStation : byModel,
  };
}

export const live = { fetchStations, fetchDaily, fetchPast, now: () => Date.now(), sleep: (ms: number) => new Promise<void>((r) => setTimeout(r, ms)) };
/**
 * Fills the season's missing days once, from November 1. Saved days are never changed. Sensor days cost no weather calls;
 * the rest come from Open-Meteo, for resorts without a sensor. Stops at the call limits, and running it again continues.
 */
export async function fillSeason(o: { state: State; resorts: ResortIndex[]; deps?: typeof live }) {
  const { state, resorts } = o, d = o.deps ?? live, now = d.now(), from = seasonStart(iso(now)), errors: string[] = [], filled = new Set<string>();
  if (!from) return { stations: 0, modeled: 0, left: 0, filled, error: 'No season from July to October' };
  const matched = state.stations(), length = daysBetween(from, iso(now));

  let stations = 0;
  const withStation = resorts.filter((r) => matched.has(r.key));
  if (withStation.length) try {
    const ids = new Set(withStation.map((r) => matched.get(r.key)!.match.triplet));
    const days = await d.fetchDaily((await d.fetchStations()).filter((s) => ids.has(s.triplet)), from, iso(now));
    for (const r of withStation) {
      const got = days.get(matched.get(r.key)!.match.triplet) ?? [];
      if (!got.length) continue;
      state.fillHistory(got.map((x) => ({ key: r.key, kind: 'station', ...x })));
      filled.add(r.key);
      stations++;
    }
  } catch (e) { errors.push(`SNOTEL: ${e}`); }

  const enough = (r: ResortIndex) => state.history(r.key, from).filter((h) => h.kind === 'modeled' && h.newCm !== null).length >= length * 0.9;
  const want = resorts.filter((r) => !matched.has(r.key) && !enough(r)), past = length + 2;
  let modeled = 0;
  for (let i = 0; i < want.length; i += BATCH) {
    const batch = want.slice(i, i + BATCH), began = d.now();
    try {
      const got = await d.fetchPast(batch.map((r) => ({ lat: r.center[1], lng: r.center[0], elevationM: (r.minM + r.maxM) / 2 })), past, (n) => state.spend(n, d.now()));
      batch.forEach((r, j) => {
        const rows = modeledDays(got[j]!, tzlookup(r.center[1], r.center[0]), new Date(now)).filter((x) => x.day >= from);
        state.fillHistory(rows.map((x) => ({ key: r.key, kind: 'modeled', ...x })));
        filled.add(r.key);
        modeled++;
      });
    } catch (e) {
      // The next daily update decides when to call again, so a refusal here only ends this run.
      errors.push(String(e instanceof Error ? e.message : e));
      if (e instanceof QuotaError) state.set('blockedUntil', d.now() + 3_600_000);
      if (e instanceof BudgetError || e instanceof QuotaError) break;
    }
    if (i + BATCH < want.length) await d.sleep(Math.max(0, paceMs(batch.length * pastCost(past)) - (d.now() - began)));
  }
  return { stations, modeled, left: want.length - modeled, filled, error: errors.length ? [...new Set(errors)].join(' | ') : null };
}
