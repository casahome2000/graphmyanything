import type { ChartLabelsMode, ChartTheme, ChartType } from "./svg-chart.js";

/** Shared chart options for local SVG and hosted renderers. */
export type ChartAlignMode = "calendar" | "season";

export type ChartRenderSpec = {
  type?: ChartType;
  theme?: ChartTheme;
  labels?: ChartLabelsMode;
  /** `season` maps each series to a shared month/day axis (multi-year overlay). */
  align?: ChartAlignMode;
  title?: string;
  yLabel?: string;
  /** Top-right brand text; defaults to true when omitted. */
  wordmark?: boolean;
  width?: number;
  height?: number;
};