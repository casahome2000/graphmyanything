/** All supported SVG chart types (single source of truth). */
export const CHART_TYPES = [
  "line",
  "area",
  "step",
  "spline",
  "sparkline",
  "scatter",
  "bar",
  "grouped_bar",
  "stacked_bar",
  "horizontal_bar",
  "lollipop",
  "histogram",
  "boxplot",
  "calendar_heatmap",
  "kpi",
  "gauge",
  "bullet",
  "stacked_area",
  "cumulative",
  "waterfall",
] as const;

export type ChartType = (typeof CHART_TYPES)[number];

export function isChartType(value: string): value is ChartType {
  return (CHART_TYPES as readonly string[]).includes(value);
}

export function normalizeMultiChartType(
  type: ChartType,
  seriesCount: number,
): ChartType {
  if (seriesCount <= 1) {
    if (type === "grouped_bar" || type === "stacked_bar") return "bar";
    if (type === "stacked_area") return "area";
  }
  if (seriesCount > 1 && type === "bar") return "grouped_bar";
  return type;
}

export function chartTypeExpectsMulti(type: ChartType): boolean {
  return (
    type === "grouped_bar" ||
    type === "stacked_bar" ||
    type === "stacked_area"
  );
}