import type { ChartType } from "./chart-types.js";

export const CHART_WIDTH_DEFAULT = 640;
export const CHART_HEIGHT_DEFAULT = 320;
export const CHART_WIDTH_MIN = 160;
export const CHART_WIDTH_MAX = 2400;
export const CHART_HEIGHT_MIN = 80;
export const CHART_HEIGHT_MAX = 1600;

/** Baseline typography at 640×320 (px). */
const BASE_AXIS_FONT = 10;
const BASE_TITLE_FONT = 15;
const BASE_VALUE_LABEL_FONT = 9;
const BASE_WORDMARK_FONT = 11;
const BASE_EMPTY_STATE_FONT = 14;
const BASE_KPI_DELTA_FONT = 14;
const BASE_KPI_TITLE_FONT = 12;
const BASE_GAUGE_VALUE_FONT = 22;
const BASE_HISTOGRAM_AXIS_FONT = 8;
const BASE_HBAR_VALUE_FONT = 9;

const SCALE_MIN = 0.65;
const SCALE_MAX = 2.5;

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

/** Uniform scale from chart dimensions vs 640×320 baseline (clamped). */
export function chartUniformScale(W: number, H: number): number {
  const sx = W / CHART_WIDTH_DEFAULT;
  const sy = H / CHART_HEIGHT_DEFAULT;
  const raw = Math.min(sx, sy);
  return Math.min(SCALE_MAX, Math.max(SCALE_MIN, raw));
}

export function chartScaleX(W: number): number {
  return W / CHART_WIDTH_DEFAULT;
}

export function chartScaleY(H: number): number {
  return H / CHART_HEIGHT_DEFAULT;
}

function scaledFont(base: number, W: number, H: number, min = 7): number {
  const size = base * chartUniformScale(W, H);
  return Math.max(min, Math.round(size * 100) / 100);
}

export type ChartTypography = {
  uniform: number;
  title: number;
  axis: number;
  yAxisTitle: number;
  valueLabel: number;
  wordmark: number;
  emptyState: number;
  legend: number;
  kpiValue: number;
  kpiDelta: number;
  kpiTitle: number;
  gaugeValue: number;
  histogramAxis: number;
  horizontalBarValue: number;
};

export function chartTypography(W: number, H: number): ChartTypography {
  const uniform = chartUniformScale(W, H);
  const title = scaledFont(BASE_TITLE_FONT, W, H, 11);
  return {
    uniform,
    title,
    axis: scaledFont(BASE_AXIS_FONT, W, H, 8),
    yAxisTitle: scaledFont(BASE_AXIS_FONT, W, H, 8),
    valueLabel: scaledFont(BASE_VALUE_LABEL_FONT, W, H, 7),
    wordmark: scaledFont(BASE_WORDMARK_FONT, W, H, 9),
    emptyState: scaledFont(BASE_EMPTY_STATE_FONT, W, H, 11),
    legend: scaledFont(BASE_AXIS_FONT, W, H, 8),
    kpiValue: Math.max(28, (H * BASE_TITLE_FONT) / CHART_HEIGHT_DEFAULT * 1.75),
    kpiDelta: scaledFont(BASE_KPI_DELTA_FONT, W, H, 10),
    kpiTitle: scaledFont(BASE_KPI_TITLE_FONT, W, H, 9),
    gaugeValue: scaledFont(BASE_GAUGE_VALUE_FONT, W, H, 14),
    histogramAxis: scaledFont(BASE_HISTOGRAM_AXIS_FONT, W, H, 7),
    horizontalBarValue: scaledFont(BASE_HBAR_VALUE_FONT, W, H, 7),
  };
}

export type ChartPadding = { t: number; r: number; b: number; l: number };

export function chartPaddingFor(
  W: number,
  H: number,
  type: ChartType,
): ChartPadding {
  const sx = chartScaleX(W);
  const sy = chartScaleY(H);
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

/** @deprecated Prefer chartTypography().title */
export function scaledTitleFont(H: number): number {
  return Math.max(11, (BASE_TITLE_FONT * H) / CHART_HEIGHT_DEFAULT);
}

/** @deprecated Prefer chartTypography().axis */
export function scaledAxisFont(H: number): number {
  return Math.max(8, (BASE_AXIS_FONT * H) / CHART_HEIGHT_DEFAULT);
}

export function scaledTitleY(H: number): number {
  return (22 * H) / CHART_HEIGHT_DEFAULT;
}

export function scaledWordmarkY(H: number): number {
  return scaledTitleY(H);
}

export function scaledYAxisTitleX(padL: number, W: number, H: number): number {
  return padL - 44 * chartUniformScale(W, H);
}

export type LeftGutterLayout = {
  padL: number;
  yTickAnchorX: number;
  yLabelX: number | null;
};

/** Extra left inset so Y tick labels and optional rotated Y title clear the viewBox edge. */
export function resolveLeftGutter(
  W: number,
  H: number,
  basePadL: number,
  options: {
    hasYLabel: boolean;
    yTickLabelWidthsPx: number[];
  },
): LeftGutterLayout {
  const typo = chartTypography(W, H);
  const u = chartUniformScale(W, H);
  const tickInset = 6;
  const viewEdge = 8 * u;
  const gapLabelToTicks = 12 * u;
  const maxTickW = Math.max(0, ...options.yTickLabelWidthsPx);
  const yTitleW = options.hasYLabel ? typo.yAxisTitle : 0;

  const needed =
    viewEdge +
    yTitleW +
    (options.hasYLabel ? gapLabelToTicks : 0) +
    maxTickW +
    tickInset +
    4;
  const padL = Math.max(basePadL, needed);
  const yTickAnchorX = padL - tickInset;

  const yLabelX = options.hasYLabel
    ? Math.max(
        viewEdge + yTitleW * 0.5,
        yTickAnchorX - maxTickW - gapLabelToTicks - yTitleW * 0.5,
      )
    : null;

  return { padL, yTickAnchorX, yLabelX };
}

export function scaledXTickLabelY(baseY: number, H: number): number {
  return baseY + 18 * chartScaleY(H);
}

export function scaledXTickMarkY(baseY: number, H: number): number {
  return baseY + 5 * chartScaleY(H);
}

export function scaledYTickLabelOffsetY(H: number): number {
  return 4 * chartScaleY(H);
}

/** Vertical space below the plot baseline reserved for X-axis tick labels. */
export function xAxisLabelBandBelowBase(H: number, axisFont: number): number {
  return 18 * chartScaleY(H) + axisFont + 4;
}

export function barSlotCenterPx(
  plotLeft: number,
  innerW: number,
  slotIndex: number,
  slotCount: number,
): number {
  const slotW = innerW / Math.max(1, slotCount);
  return plotLeft + (slotIndex + 0.5) * slotW;
}

export function scaledLegendSwatchLen(W: number, H: number): number {
  return 20 * chartUniformScale(W, H);
}

export function scaledLegendSwatchStroke(W: number, H: number): number {
  return Math.max(2, 3 * chartUniformScale(W, H));
}

export function scaledLegendTextGap(W: number, H: number): number {
  return 6 * chartUniformScale(W, H);
}

export function scaledLegendRowGap(H: number): number {
  return 18 * chartScaleY(H);
}

export function scaledLegendItemGap(W: number, H: number): number {
  return 16 * chartUniformScale(W, H);
}

export function multiSeriesMinBottomPad(H: number): number {
  return 72 * chartScaleY(H);
}

/** Bottom padding for multi-series charts: X-axis labels + wrapped legend rows. */
export function multiSeriesBottomPadForLegend(
  W: number,
  H: number,
  legendRowCount: number,
  axisFont: number,
  legendFont: number,
): number {
  const sy = chartScaleY(H);
  const u = chartUniformScale(W, H);
  const margin = 8 * sy;
  const xBand = xAxisLabelBandBelowBase(H, axisFont);
  const legendGap = 8 * u;
  const rowGap = scaledLegendRowGap(H);
  const legendBand =
    legendRowCount <= 0
      ? 0
      : (legendRowCount - 1) * rowGap + legendFont * 1.1;
  return Math.max(
    multiSeriesMinBottomPad(H),
    margin + xBand + legendGap + legendBand,
  );
}

export function estimateTextWidthPx(text: string, fontSize: number): number {
  return text.length * fontSize * 0.55;
}

export type LegendLayoutInput = {
  label: string;
  color: string;
};

export type LegendLayoutItem = {
  textX: number;
  textY: number;
  swatchY: number;
  swatchX1: number;
  swatchX2: number;
  label: string;
  color: string;
};

export type LegendLayoutResult = {
  items: LegendLayoutItem[];
  rowCount: number;
};

export function layoutLegendItems(
  items: LegendLayoutInput[],
  padL: number,
  plotRight: number,
  legendY: number,
  W: number,
  H: number,
  fontSize: number,
): LegendLayoutResult {
  const swatchLen = scaledLegendSwatchLen(W, H);
  const textGap = scaledLegendTextGap(W, H);
  const itemGap = scaledLegendItemGap(W, H);
  const rowGap = scaledLegendRowGap(H);
  const maxX = plotRight;
  let x = padL;
  let y = legendY;
  let rowCount = items.length > 0 ? 1 : 0;
  const placed: LegendLayoutItem[] = [];

  for (const item of items) {
    const labelWidth = estimateTextWidthPx(item.label, fontSize);
    const itemWidth = swatchLen + textGap + labelWidth + itemGap;
    if (x + itemWidth > maxX && x > padL) {
      x = padL;
      y += rowGap;
      rowCount += 1;
    }
    placed.push({
      textX: x + swatchLen + textGap,
      textY: y + fontSize * 0.35,
      swatchY: y,
      swatchX1: x,
      swatchX2: x + swatchLen,
      label: item.label,
      color: item.color,
    });
    x += itemWidth;
  }
  return { items: placed, rowCount };
}

export function countLegendRows(
  items: LegendLayoutInput[],
  padL: number,
  plotRight: number,
  W: number,
  H: number,
  fontSize: number,
): number {
  return layoutLegendItems(items, padL, plotRight, 0, W, H, fontSize).rowCount;
}

export function scaledMarkerRadius(W: number, H: number): number {
  return Math.max(2.5, 3.5 * chartUniformScale(W, H));
}

export function scaledMarkerHitRadius(W: number, H: number): number {
  return Math.max(10, 14 * chartUniformScale(W, H));
}