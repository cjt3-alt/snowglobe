import type { Reading } from '@snowglobe/shared';

export interface ReportedSnow { baseDepth: Reading; new24?: Reading; new48?: Reading; new72?: Reading; liftsOpen?: number; runsOpen?: number }
export interface ReportedProvider { name: string; fetchReports(resortKeys: string[]): Promise<Map<string, ReportedSnow>> }

/** v1 has no licensed resort feed. Resort sites may be read only under the rules in SPEC.md 4.5.1. */
export const NullReportedProvider: ReportedProvider = { name: 'none', fetchReports: async () => new Map() };
