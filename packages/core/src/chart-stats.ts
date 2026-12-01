import type { DataPoint } from "./lttb.js";

export function sortedValues(points: DataPoint[]): number[] {
  return [...points.map((p) => p.value)].sort((a, b) => a - b);
}

export function quantile(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0;
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  if (lo === hi) return sorted[lo]!;
  const w = pos - lo;
  return sorted[lo]! * (1 - w) + sorted[hi]! * w;
}

export function fiveNumberSummary(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  if (sorted.length === 0) {
    return { min: 0, q1: 0, median: 0, q3: 0, max: 0, outliers: [] as number[] };
  }
  const q1 = quantile(sorted, 0.25);
  const median = quantile(sorted, 0.5);
  const q3 = quantile(sorted, 0.75);
  const iqr = q3 - q1;
  const loFence = q1 - 1.5 * iqr;
  const hiFence = q3 + 1.5 * iqr;
  const inliers = sorted.filter((v) => v >= loFence && v <= hiFence);
  const min = inliers[0] ?? sorted[0]!;
  const max = inliers[inliers.length - 1] ?? sorted[sorted.length - 1]!;
  const outliers = sorted.filter((v) => v < loFence || v > hiFence);
  return { min, q1, median, q3, max, outliers };
}

/** Sturges rule capped between 10 and 25 bins. */
export function histogramBinCount(n: number): number {
  if (n <= 0) return 10;
  const sturges = Math.ceil(Math.log2(n) + 1);
  return Math.min(25, Math.max(10, sturges));
}

export function histogramBins(
  points: DataPoint[],
): { lo: number; hi: number; count: number }[] {
  const vals = points.map((p) => p.value);
  if (vals.length === 0) return [];
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const n = histogramBinCount(vals.length);
  const span = max - min || 1;
  const width = span / n;
  const counts = new Array<number>(n).fill(0);
  for (const v of vals) {
    let idx = Math.floor((v - min) / span * n);
    if (idx >= n) idx = n - 1;
    counts[idx]! += 1;
  }
  return counts.map((count, i) => ({
    lo: min + i * width,
    hi: min + (i + 1) * width,
    count,
  }));
}

export function cumulativePoints(points: DataPoint[]): DataPoint[] {
  const sorted = [...points].sort((a, b) => a.ts - b.ts);
  let sum = 0;
  return sorted.map((p) => {
    sum += p.value;
    return { ts: p.ts, value: sum };
  });
}