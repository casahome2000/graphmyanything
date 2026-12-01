import type { ChartType } from "./chart-types.js";

export const CHART_WIDTH_DEFAULT = 640;
export const CHART_HEIGHT_DEFAULT = 320;
export const CHART_WIDTH_MIN = 160;
export const CHART_WIDTH_MAX = 2400;
export const CHART_HEIGHT_MIN = 80;
export const CHART_HEIGHT_MAX = 1600;

export function clampChartWidth(width?: number): number {
  if (width == null || !Number.isFinite(width)) return CHART_WIDTH_DEFAULT;
  return Math.min(CHART_WIDTH_MAX, Math.max(CHART_WIDTH_MIN, Math.round(width)));
}

export function clampChartHeight(height?: number): number {
  if (height == null || !Number.isFinite(height)) return CHART_HEIGHT_DEFAULT;
  return Math.min(
    CHART_HEIGHT_MAX,
    Math.max(CHART_HEIGHT_MIN, Math.round(height)),
  );
}

export type ChartPadding = { t: number; r: number; b: number; l: number };

export function chartPaddingFor(
  W: number,
  H: number,
  type: ChartType,
): ChartPadding {
  const sx = W / CHART_WIDTH_DEFAULT;
  const sy = H / CHART_HEIGHT_DEFAULT;
  if (type === "sparkline") {
    return { t: 8 * sy, r: 8 * sx, b: 8 * sy, l: 8 * sx };
  }
  if (type === "kpi" || type === "gauge") {
    return { t: 28 * sy, r: 24 * sx, b: 24 * sy, l: 24 * sx };
  }
  if (type === "calendar_heatmap") {
    return { t: 32 * sy, r: 16 * sx, b: 40 * sy, l: 48 * sx };
  }
  return {
    t: 36 * sy,
    r: 36 * sx,
    b: 56 * sy,
    l: 60 * sx,
  };
}

export function scaledTitleBottomY(H: number): number {
  return (30 * H) / CHART_HEIGHT_DEFAULT;
}

export function scaledTitleFont(H: number): number {
  return Math.max(11, (15 * H) / CHART_HEIGHT_DEFAULT);
}

export function scaledAxisFont(H: number): number {
  return Math.max(8, (10 * H) / CHART_HEIGHT_DEFAULT);
}