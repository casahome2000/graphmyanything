import type { DataPoint } from "./lttb.js";

const SEC_DAY = 86_400;
/** Fixed leap year for synthetic season axis (valid URL timestamps). */
const SEASON_EPOCH_YEAR = 2000;

/** Month/day key stable across leap years (month 0–11, day 1–31). */
export function monthDayKeyUtc(ts: number): number {
  const d = new Date(ts * 1000);
  return d.getUTCMonth() * 100 + d.getUTCDate();
}

export function syntheticTsFromMonthDayKey(key: number): number {
  const month = Math.floor(key / 100);
  const day = key % 100;
  return Date.UTC(SEASON_EPOCH_YEAR, month, day) / 1000;
}

/** @deprecated Use monthDayKeyUtc for season overlay (leap-safe). */
export function dayOfYearUtc(ts: number): number {
  return monthDayKeyUtc(ts);
}

export function syntheticTsFromDayOfYear(doy: number): number {
  return syntheticTsFromMonthDayKey(doy);
}

export function formatSeasonAxisTick(ts: number): string {
  const d = new Date(ts * 1000);
  return `${d.getUTCMonth() + 1}/${d.getUTCDate()}`;
}

export type SeasonAlignedMetrics = {
  pointsByMetric: Record<string, DataPoint[]>;
  monthDayMin: number;
  monthDayMax: number;
  spanSec: number;
};

/** Overlay multiple calendar years on one month/day axis (trim to data span). */
export function alignMetricsToSeason(
  byMetric: Record<string, DataPoint[]>,
): SeasonAlignedMetrics {
  const pointsByMetric: Record<string, DataPoint[]> = {};
  let monthDayMin = 12_31;
  let monthDayMax = 0;
  for (const [name, rows] of Object.entries(byMetric)) {
    const mapped: DataPoint[] = [];
    for (const p of rows) {
      const key = monthDayKeyUtc(p.ts);
      monthDayMin = Math.min(monthDayMin, key);
      monthDayMax = Math.max(monthDayMax, key);
      mapped.push({ ts: syntheticTsFromMonthDayKey(key), value: p.value });
    }
    mapped.sort((a, b) => a.ts - b.ts);
    pointsByMetric[name] = mapped;
  }
  if (monthDayMin > monthDayMax) {
    monthDayMin = 101;
    monthDayMax = 1231;
  }
  const trimmed: Record<string, DataPoint[]> = {};
  const minTs = syntheticTsFromMonthDayKey(monthDayMin);
  const maxTs = syntheticTsFromMonthDayKey(monthDayMax);
  for (const [name, rows] of Object.entries(pointsByMetric)) {
    trimmed[name] = rows.filter((p) => p.ts >= minTs && p.ts <= maxTs);
  }
  return {
    pointsByMetric: trimmed,
    monthDayMin,
    monthDayMax,
    spanSec: Math.max(maxTs - minTs, SEC_DAY),
  };
}