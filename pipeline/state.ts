import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { Conditions, ResortDetail } from '@snowglobe/shared';
import type { modeledReadings } from './sources/openmeteo.ts';
import type { stationReadings } from './sources/snotel.ts';
import type { StationMatch } from './steps/matchStations.ts';

const HOUR = 3_600_000;
/** What one weather fetch gave for one resort, already reduced to readings that carry their own time. */
export interface Weather { modeled: ReturnType<typeof modeledReadings>; forecast: ResortDetail['forecast']; mid: Conditions; summit: Conditions | null }
export interface StationRow { match: StationMatch; readings: ReturnType<typeof stationReadings> }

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
