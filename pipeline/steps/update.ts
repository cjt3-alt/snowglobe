import { randomUUID } from 'node:crypto';
import tzlookup from '@photostructure/tz-lookup';
import { ResortDetail, SnowFile, type OpenReport, type Place, type ResortIndex, type SnowSummary } from '@snowglobe/shared';
import { QuotaError, sleep as realSleep } from '../http.ts';
import { BATCH, conditionsAt, fetchPoints, forecastBlocks, forecastDays, hourlyAt, modeledOvernight, modeledReadings, nightWindow, paceMs, type Point } from '../sources/openmeteo.ts';
import { NullReportedProvider } from '../sources/reported.ts';
import { ReadError, readSite, RefusedError, SITE_READERS } from '../sources/resortSites.ts';
import { fetchHourly, fetchStations, stationOvernight, stationReadings } from '../sources/snotel.ts';
import { inScope, WORLD, type Scope } from '../scope.ts';
import { BudgetError, type State, type StationRow, type Weather } from '../state.ts';
import { bestNight, mergeSnow } from './buildSnow.ts';
import { batches, COVERED, dataTime, dueWeather, places, reportDue, STATIONS_EVERY } from './due.ts';
import { modeledDays, stationDays, type HistoryRow } from './history.ts';
import { matchStation, type StationOverrides } from './matchStations.ts';
import { publishSnow, writeAllAtomic } from './publish.ts';
import { seasonOf, seasonStart } from './season.ts';

const HOUR = 3_600_000, STATION_MAX_AGE = 6 * HOUR;
/** The network and the clock, replaceable in tests. */
export const live = { fetchPoints, fetchStations, fetchHourly, readSite, sleep: realSleep, now: () => Date.now() };
export type Deps = typeof live;

export interface RunLog {
  at: string; attempted: number; succeeded: number; failed: number; deferred: number; stationMatches: number | null;
  openMeteoCalls: number; seconds: number; published: boolean; dataTime: string | null; error: string | null;
  /** Trouble with a resort's own page. It costs only that resort its report, so it does not fail the run. */
  pageErrors: string | null;
}

/** Fetches whatever is due (or `force`), saves it, and publishes from everything saved. Returns null when nothing was due. */
export async function update(o: { state: State; resorts: ResortIndex[]; publicDir: string; overrides?: StationOverrides; force?: ResortIndex[]; deps?: Deps; scope?: Scope }): Promise<RunLog | null> {
  const { state, resorts } = o, d = o.deps ?? live, scope = o.scope ?? WORLD, t0 = d.now(), errors: string[] = [], pageErrors: string[] = [];
  const want = o.force ?? dueWeather(resorts, state.weatherTimes(), t0, scope.focus);
  const stationsDue = t0 - (state.get<number>('stationsAt') ?? 0) >= STATIONS_EVERY;
  const saved = openReports(state), reportsDue = resorts.filter((r) => SITE_READERS[r.key] && reportDue(saved[r.key]?.triedAt, t0, SITE_READERS[r.key]!.tz, saved[r.key]?.refused));
  if (!want.length && !stationsDue && !reportsDue.length) return null;
  const callsBefore = state.used(24 * HOUR, t0);

  let stationMatches: number | null = null;
  if (stationsDue) {
    try {
      const { rows, history } = await loadStations(resorts, o.overrides ?? {}, d);
      state.replaceStations(rows);
      state.saveHistory(history);
      state.set('stationsAt', t0);
      stationMatches = rows.size;
    } catch (e) { errors.push(`SNOTEL: ${e}`); }
  }

  for (const r of reportsDue) {
    // A page we cannot understand clears what we had. After a network error the last report stays, with its own time, for the rest of its day.
    let report = saved[r.key]?.report ?? null, refused = false;
    try { report = await d.readSite(SITE_READERS[r.key]!, d.now()); } catch (e) { if (e instanceof ReadError) report = null; refused = e instanceof RefusedError; pageErrors.push(`${r.slug}: ${refused ? 'refused, ' : ''}${e}`); }
    saved[r.key] = { triedAt: t0, report, refused };
    state.set('openReports', saved);
  }

  const id = state.get<{ id: string }>('lock')?.id ?? randomUUID();
  const done: string[] = [], matched = new Set(state.stations().keys());
  let lost = false, failed = 0, inARow = 0, handled = 0;
  for (const batch of batches(want, BATCH, scope.focus)) {
    const began = d.now(), points = batch.flatMap((r) => toPoints(r, scope.focus));
    if (!state.lock(id, began)) { lost = true; errors.push('Another run took over'); break; }
    try {
      const got = await d.fetchPoints(points.map((p) => p.point), (n) => state.spend(n, d.now()));
      const at = d.now();
      const rows = new Map<string, Weather>(), history: HistoryRow[] = [];
      got.forEach((loc, i) => {
        if (!loc) return;
        const { r, place, point } = points[i]!, now = new Date(at), conditions = conditionsAt(loc, point.elevationM, now), tz = tzlookup(r.center[1], r.center[0]);
        const hours = hourlyAt(loc, place, point.elevationM, tz, now);
        if (place !== 'mid') { const row = rows.get(r.key); if (row) { row[place] = conditions; row.hours!.places.push(...hours.places); } return; }
        const modeled = modeledReadings(loc, now);
        for (const day of modeledDays(loc, tz, now)) history.push({ key: r.key, kind: 'modeled', ...day });
        rows.set(r.key, { modeled, mid: conditions, summit: null, forecast: { sourceName: 'Open-Meteo', observedAt: modeled.next72.observedAt, elevationM: Math.round(loc.elevation), days: forecastDays(loc, tz, now), blocks: forecastBlocks(loc, tz, now) }, overnight: modeledOvernight(loc, tz, now), hours });
      });
      state.saveWeather([...rows].map(([k, w]) => [k, at, w]));
      state.saveHistory(history);
      // Only where a sensor can settle it. Elsewhere it would be the model against itself.
      state.logForecasts([...rows].flatMap(([key, w]) => (matched.has(key) ? [{ key, days: w.forecast.days }] : [])));
      done.push(...rows.keys());
      const missed = batch.filter((r) => !rows.has(r.key));
      failed += missed.length;
      if (missed.length) errors.push(`Unreadable weather for ${missed.map((r) => r.slug).join(', ')}`);
      inARow = 0;
    } catch (e) {
      if (e instanceof BudgetError) { console.log(`${e.message}. The rest waits for the next check.`); break; }
      if (e instanceof QuotaError) {
        // Believe the service over our own count, and stay away until its window has passed.
        const nextDay = new Date(at0(d.now())).getTime() + 24 * HOUR + 5 * 60_000;
        state.set('blockedUntil', /hourly/i.test(e.message) ? d.now() + HOUR : /monthly/i.test(e.message) ? d.now() + 24 * HOUR : nextDay);
        errors.push(`Quota: ${e.message}`);
        break;
      }
      errors.push(String(e));
      failed += batch.length;
      if (++inARow >= 3) { handled += batch.length; break; }
    }
    handled += batch.length;
    if (handled < want.length) await d.sleep(Math.max(0, paceMs(points.length) - (d.now() - began)));
  }

  // A run that lost its lock leaves publishing to the one that holds it.
  const end = d.now(), out = lost ? { published: false, dataTime: null } : await publish(o.state, resorts, o.publicDir, new Set([...done, ...reportsDue.map((r) => r.key)]), end, scope);
  const log: RunLog = {
    at: new Date(t0).toISOString(), attempted: want.length, succeeded: done.length, failed, deferred: want.length - done.length - failed, stationMatches,
    openMeteoCalls: state.used(24 * HOUR, t0) - callsBefore, seconds: Math.round((end - t0) / 1000), ...out, error: errors.length ? [...new Set(errors)].join(' | ').slice(0, 1000) : null,
    pageErrors: pageErrors.length ? pageErrors.join(' | ').slice(0, 1000) : null,
  };
  return log;
}
const at0 = (ms: number) => new Date(ms).setUTCHours(0, 0, 0, 0);

function toPoints(r: ResortIndex, focus: boolean): { r: ResortIndex; place: Place; point: Point }[] {
  const height = { base: r.minM, mid: (r.minM + r.maxM) / 2, summit: r.maxM };
  return places(r, focus).map((place) => ({ r, place, point: { lat: r.center[1], lng: r.center[0], elevationM: height[place] } }));
}

async function loadStations(resorts: ResortIndex[], ov: StationOverrides, d: Deps): Promise<{ rows: Map<string, StationRow>; history: HistoryRow[] }> {
  const all = await d.fetchStations(), now = new Date(d.now());
  const matches = resorts.flatMap((r) => { const match = matchStation(r, all, ov); return match ? [{ key: r.key, match }] : []; });
  const wanted = new Set(matches.map((m) => m.match.triplet)), byId = new Map(all.map((s) => [s.triplet, s]));
  const series = await d.fetchHourly(all.filter((s) => wanted.has(s.triplet)), now);
  const zone = new Map(resorts.map((r) => [r.key, tzlookup(r.center[1], r.center[0])]));
  const history = matches.flatMap(({ key, match }) => {
    const s = series.get(match.triplet);
    return s ? stationDays(s, zone.get(key)!, now).map((day): HistoryRow => ({ key, kind: 'station', ...day })) : [];
  });
  const rows = new Map(matches.map(({ key, match }): [string, StationRow] => {
    const s = series.get(match.triplet), st = byId.get(match.triplet)!;
    return [key, { match, readings: s ? stationReadings(st, s, now) : null, overnight: s ? stationOvernight(st, s, nightWindow(zone.get(key)!, now), now) : null }];
  }));
  return { rows, history };
}

/** The last report from each resort's own page, and when we last tried. */
const openReports = (state: State) => state.get<Record<string, { triedAt: number; report: OpenReport | null; refused?: boolean }>>('openReports') ?? {};

/** Rebuilds the published files from saved state. Under 90% coverage, snow.json stays as it was. */
export async function publish(state: State, resorts: ResortIndex[], dir: string, changed: Set<string>, now: number, scope: Scope = WORLD): Promise<{ published: boolean; dataTime: string | null }> {
  const weather = state.weather(), stations = state.stations(), opens = openReports(state), reports = await NullReportedProvider.fetchReports(resorts.map((r) => r.key));
  const summaries: SnowSummary[] = [], details: [string, unknown][] = [], seasons: [string, unknown][] = [];
  let covered = 0;
  for (const r of resorts) {
    const row = weather.get(r.key);
    if (!row) continue;
    if (now - row.at < COVERED) covered++;
    const s = stations.get(r.key), usable = s?.readings && now - Date.parse(s.readings.depth.observedAt) <= STATION_MAX_AGE ? s.readings : null;
    const tz = tzlookup(r.center[1], r.center[0]), rewrite = changed.has(r.key) || s, wanted = inScope(scope, r) && (scope.focus || rewrite);
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
    const season = wanted ? seasonOf(r.key, state.history(r.key, seasonStart(today) ?? today), today, s ? (s.readings?.depth.sourceName ?? s.match.name) : null) : null;
    const plain = mergeSnow(r.key, row.w.modeled, usable, reports.get(r.key)), overnight = bestNight(row.w.overnight, usable ? s!.overnight : null);
    const summary: SnowSummary = { ...plain, ...(overnight ? { overnight } : {}), ...(season ? { season: season.total } : {}) };
    // The site before the rebuild downloads this file for every resort and does not read the new fields.
    summaries.push(scope.focus ? summary : plain);
    if (season && rewrite) seasons.push([`${r.slug}.json`, season.file]);
    if (rewrite) details.push([`${r.slug}.json`, ResortDetail.parse({
      key: r.key, generatedAt: new Date(row.at).toISOString(), tz, summary,
      forecast: row.w.forecast, mid: row.w.mid, summit: row.w.summit, base: row.w.base ?? null, ...(row.w.hours ? { hours: row.w.hours } : {}), station: usable ? s!.match : null,
      ...(SITE_READERS[r.key] ? { open: opens[r.key]?.report ?? null } : {}),
    } satisfies ResortDetail)]);
  }
  await writeAllAtomic(`${dir}detail`, details);
  await writeAllAtomic(`${dir}season`, seasons);
  const time = dataTime(resorts, new Map([...weather].map(([k, v]) => [k, v.at])));
  const generatedAt = new Date(time).toISOString();
  const published = publishSnow(`${dir}snow.json`, SnowFile.parse({ generatedAt, resorts: summaries }), covered, resorts.length);
  return { published, dataTime: time ? generatedAt : null };
}

/** Modeled depth against sensor depth at matched resorts, for the open decision on showing it. */
export function compareDepth(state: State): { resorts: number; medianErrorPct: number; medianAbsErrorPct: number; offByOverHalf: number } | null {
  const weather = state.weather();
  const errs = [...state.stations()].flatMap(([k, s]) => {
    const real = s.readings?.depth.value, model = weather.get(k)?.w.modeled.depth.value;
    return real != null && model != null && real >= 10 ? [((model - real) / real) * 100] : [];
  });
  if (!errs.length) return null;
  const mid = (xs: number[]) => Math.round(xs.sort((a, b) => a - b)[xs.length >> 1]!);
  return { resorts: errs.length, medianErrorPct: mid([...errs]), medianAbsErrorPct: mid(errs.map(Math.abs)), offByOverHalf: errs.filter((e) => Math.abs(e) > 50).length };
}
