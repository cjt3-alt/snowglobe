import type { Reading } from '@snowglobe/shared';

export interface ReportedSnow { baseDepth: Reading; new24?: Reading; new48?: Reading; new72?: Reading; liftsOpen?: number; runsOpen?: number }
export interface ReportedProvider { name: string; fetchReports(resortKeys: string[]): Promise<Map<string, ReportedSnow>> }

/** v1 has no licensed resort feed. Never replace this with a scraper. */
export const NullReportedProvider: ReportedProvider = { name: 'none', fetchReports: async () => new Map() };
