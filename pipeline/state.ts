import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { Conditions, Hours, Overnight, ResortDetail } from '@snowglobe/shared';
import type { modeledReadings } from './sources/openmeteo.ts';
import type { stationReadings } from './sources/snotel.ts';
import type { HistoryRow } from './steps/history.ts';
import type { StationMatch } from './steps/matchStations.ts';

const HOUR = 3_600_000;
/** What one weather fetch gave for one resort, already reduced to readings that carry their own time. */
export interface Weather { modeled: ReturnType<typeof modeledReadings>; forecast: ResortDetail['forecast']; mid: Conditions; summit: Conditions | null; base?: Conditions | null; overnight?: Overnight; hours?: Hours }
export interface StationRow { match: StationMatch; readings: ReturnType<typeof stationReadings>; overnight?: Overnight | null }

/** Our own ceilings, under Open-Meteo's 5,000 / 10,000 / 300,000. Windows roll, which is stricter than a calendar day. */
export const LIMITS = [{ name: 'hour', ms: HOUR, max: 4_500 }, { name: 'day', ms: 24 * HOUR, max: 9_000 }, { name: 'month', ms: 30 * 24 * HOUR, max: 280_000 }] as const;
export class BudgetError extends Error {}

export class State {
  readonly db: DatabaseSync;
  constructor(path: string) {
    if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
    this.db = new DatabaseSync(path);
    this.db.exec(`PRAGMA busy_timeout = 5000;
      CREATE TABLE IF NOT EXISTS weather (key TEXT PRIMARY KEY, at INTEGER NOT NULL, data TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS station (key TEXT PRIMARY KEY, data TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS calls (at INTEGER NOT NULL, n INTEGER NOT NULL);
      CREATE INDEX IF NOT EXISTS calls_at ON calls (at);
      CREATE TABLE IF NOT EXISTS history (key TEXT, day TEXT, kind TEXT, new_cm REAL, depth_cm REAL, swe_cm REAL, PRIMARY KEY (key, day, kind)) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS forecast_log (key TEXT, made TEXT, cm TEXT NOT NULL, PRIMARY KEY (key, made)) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS meta (name TEXT PRIMARY KEY, value TEXT NOT NULL);`);
  }
  tx(fn: () => void) {
    this.db.exec('BEGIN IMMEDIATE');
    try { fn(); this.db.exec('COMMIT'); } catch (e) { this.db.exec('ROLLBACK'); throw e; }
  }
  get<T>(name: string): T | null {
    const row = this.db.prepare('SELECT value FROM meta WHERE name = ?').get(name);
    return row ? JSON.parse(row.value as string) : null;
  }
  set(name: string, value: unknown) { this.db.prepare('INSERT OR REPLACE INTO meta VALUES (?, ?)').run(name, JSON.stringify(value)); }

  used(ms: number, now: number): number {
    return Number(this.db.prepare('SELECT COALESCE(SUM(n), 0) AS n FROM calls WHERE at > ?').get(now - ms)!.n);
  }
  /** Calls we may still make right now. */
  left(now: number): number {
    if ((this.get<number>('blockedUntil') ?? 0) > now) return 0;
    return Math.max(0, Math.min(...LIMITS.map((l) => l.max - this.used(l.ms, now))));
  }
  /** Written down before the request goes out, so a crash or a retry can never undercount. */
  spend(n: number, now: number) {
    this.tx(() => {
      if (this.left(now) < n) throw new BudgetError(`Own limit reached, ${n} calls wanted, ${this.left(now)} left`);
      this.db.prepare('INSERT INTO calls VALUES (?, ?)').run(now, n);
      this.db.prepare('DELETE FROM calls WHERE at < ?').run(now - 31 * 24 * HOUR);
    });
  }

  saveWeather(rows: [key: string, at: number, w: Weather][]) {
    const q = this.db.prepare('INSERT OR REPLACE INTO weather VALUES (?, ?, ?)');
    this.tx(() => { for (const [k, at, w] of rows) q.run(k, at, JSON.stringify(w)); });
  }
  weatherTimes(): Map<string, number> {
    return new Map(this.db.prepare('SELECT key, at FROM weather').all().map((r) => [r.key as string, Number(r.at)]));
  }
  weather(): Map<string, { at: number; w: Weather }> {
    return new Map(this.db.prepare('SELECT * FROM weather').all().map((r) => [r.key as string, { at: Number(r.at), w: JSON.parse(r.data as string) as Weather }]));
  }
  /** Never deleted: unlike everything else here, this cannot be downloaded again. A later gap does not erase a known value. */
  saveHistory(rows: HistoryRow[]) {
    const q = this.db.prepare(`INSERT INTO history VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT DO UPDATE SET
      new_cm = COALESCE(excluded.new_cm, new_cm), depth_cm = COALESCE(excluded.depth_cm, depth_cm), swe_cm = COALESCE(excluded.swe_cm, swe_cm)`);
    this.tx(() => { for (const r of rows) if (r.newCm !== null || r.depthCm !== null || r.sweCm !== null) q.run(r.key, r.day, r.kind, r.newCm, r.depthCm, r.sweCm); });
  }
  /** For days fetched afterwards. Only fills gaps: whatever is already saved wins. */
  fillHistory(rows: HistoryRow[]) {
    const q = this.db.prepare(`INSERT INTO history VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT DO UPDATE SET
      new_cm = COALESCE(new_cm, excluded.new_cm), depth_cm = COALESCE(depth_cm, excluded.depth_cm), swe_cm = COALESCE(swe_cm, excluded.swe_cm)`);
    this.tx(() => { for (const r of rows) if (r.newCm !== null || r.depthCm !== null || r.sweCm !== null) q.run(r.key, r.day, r.kind, r.newCm, r.depthCm, r.sweCm); });
  }
  history(key: string, from = ''): HistoryRow[] {
    return this.db.prepare('SELECT * FROM history WHERE key = ? AND day >= ? ORDER BY day, kind').all(key, from)
      .map((r) => ({ key, day: r.day as string, kind: r.kind as HistoryRow['kind'], newCm: r.new_cm as number | null, depthCm: r.depth_cm as number | null, sweCm: r.swe_cm as number | null }));
  }
  /** The first forecast made each day, starting with that day, to check later against what a sensor measured. */
  logForecasts(rows: { key: string; days: { date: string; cm: number | null }[] }[]) {
    const q = this.db.prepare('INSERT OR IGNORE INTO forecast_log VALUES (?, ?, ?)');
    this.tx(() => { for (const r of rows) if (r.days[0]) q.run(r.key, r.days[0].date, JSON.stringify(r.days.map((d) => d.cm))); });
  }
  historySpan(): { resorts: number; days: number; first: string | null; last: string | null } {
    const r = this.db.prepare('SELECT COUNT(DISTINCT key) AS resorts, COUNT(DISTINCT day) AS days, MIN(day) AS first, MAX(day) AS last FROM history').get()!;
    return { resorts: Number(r.resorts), days: Number(r.days), first: r.first as string | null, last: r.last as string | null };
  }
  replaceStations(rows: Map<string, StationRow>) {
    const q = this.db.prepare('INSERT INTO station VALUES (?, ?)');
    this.tx(() => { this.db.exec('DELETE FROM station'); for (const [k, r] of rows) q.run(k, JSON.stringify(r)); });
  }
  stations(): Map<string, StationRow> {
    return new Map(this.db.prepare('SELECT * FROM station').all().map((r) => [r.key as string, JSON.parse(r.data as string) as StationRow]));
  }

  /** One run at a time. A lock not renewed for 10 minutes belongs to a run that died or slept through. */
  lock(id: string, now: number): boolean {
    let ok = false;
    this.tx(() => {
      const held = this.get<{ id: string; at: number }>('lock');
      ok = !held || held.id === id || now - held.at > 10 * 60_000;
      if (ok) this.set('lock', { id, at: now });
    });
    return ok;
  }
  unlock(id: string) { if (this.get<{ id: string }>('lock')?.id === id) this.db.exec("DELETE FROM meta WHERE name = 'lock'"); }
}
