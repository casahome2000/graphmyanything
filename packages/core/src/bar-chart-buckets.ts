import type { DataPoint } from "./lttb.js";

export const MAX_BAR_BUCKETS = 120;

function barBucketIndex(
  ts: number,
  xMin: number,
  span: number,
  nBuckets: number,
): number {
  let idx = Math.floor(((ts - xMin) / span) * nBuckets);
  if (idx < 0) idx = 0;
  if (idx >= nBuckets) idx = nBuckets - 1;
  return idx;
}

/** Last value per equal-width time bucket (≤ {@link MAX_BAR_BUCKETS} bars). */
export function bucketPointsForBarChart(points: DataPoint[]): DataPoint[] {
  if (points.length === 0) return [];
  const sorted = [...points].sort((a, b) => a.ts - b.ts);
  if (sorted.length <= MAX_BAR_BUCKETS) return sorted;

  const xMin = sorted[0]!.ts;
  const xMax = sorted[sorted.length - 1]!.ts;
  const span = xMax - xMin || 1;
  const nBuckets = MAX_BAR_BUCKETS;
  const bucketWidth = span / nBuckets;
  const byIdx = new Map<number, DataPoint>();

  for (const p of sorted) {
    const idx = barBucketIndex(p.ts, xMin, span, nBuckets);
    const ts = xMin + idx * bucketWidth + bucketWidth / 2;
    byIdx.set(idx, { ts, value: p.value });
  }

  return [...byIdx.keys()]
    .sort((a, b) => a - b)
    .map((idx) => byIdx.get(idx)!);
}

export type BarBucketGrid = {
  xMin: number;
  span: number;
  bucketWidth: number;
  /** Sorted bucket indices (≤ MAX_BAR_BUCKETS). */
  indices: number[];
  /** values[seriesIndex][bucketSlot] — last value per shared bucket. */
  values: (number | null)[][];
  tsAtIndex: (idx: number) => number;
};

/** Shared time buckets for grouped multi-series bar charts. */
export function buildBarBucketGrid(seriesList: DataPoint[][]): BarBucketGrid {
  const flat = seriesList.flat();
  const xMin = Math.min(...flat.map((p) => p.ts));
  const xMax = Math.max(...flat.map((p) => p.ts));
  const span = xMax - xMin || 1;
  const nBuckets = MAX_BAR_BUCKETS;
  const bucketWidth = span / nBuckets;
  const tsAtIndex = (idx: number) => xMin + idx * bucketWidth + bucketWidth / 2;

  const idxSet = new Set<number>();
  const perSeries = seriesList.map(
    () => new Map<number, number>(),
  );

  for (let si = 0; si < seriesList.length; si++) {
    const sorted = [...seriesList[si]!].sort((a, b) => a.ts - b.ts);
    for (const p of sorted) {
      const idx = barBucketIndex(p.ts, xMin, span, nBuckets);
      idxSet.add(idx);
      perSeries[si]!.set(idx, p.value);
    }
  }

  const indices = [...idxSet].sort((a, b) => a - b);
  const values = perSeries.map((m) =>
    indices.map((idx) => m.get(idx) ?? null),
  );

  return { xMin, span, bucketWidth, indices, values, tsAtIndex };
}