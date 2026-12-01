import type { ChartType } from "./chart-types.js";
import { escapeXml } from "./svg-chart.js";

export const MARKER_R = 3.5;
export const MARKER_HIT_R = 14;

/** Overlay point markers at (scaleX(ts), scaleY(value)) — not scatter (dots are self-markers). */
export function chartTypeUsesCartesianPointMarkers(type: ChartType): boolean {
  return (
    type === "line" ||
    type === "area" ||
    type === "step" ||
    type === "spline" ||
    type === "stacked_area" ||
    type === "cumulative"
  );
}

export function chartTypeUsesGeometryMarkers(type: ChartType): boolean {
  return (
    type === "bar" ||
    type === "grouped_bar" ||
    type === "stacked_bar" ||
    type === "horizontal_bar" ||
    type === "lollipop" ||
    type === "histogram" ||
    type === "boxplot" ||
    type === "calendar_heatmap" ||
    type === "waterfall"
  );
}

export function chartTypeSkipsValueLabels(type: ChartType): boolean {
  return (
    chartTypeUsesGeometryMarkers(type) ||
    type === "kpi" ||
    type === "gauge" ||
    type === "bullet" ||
    type === "sparkline"
  );
}

export function wrapGmaMarker(tip: string, shapeSvg: string): string {
  const tipXml = escapeXml(tip);
  const aria = escapeXml(tip);
  return `<g class="gma-marker" role="graphics-symbol" aria-label="${aria}">
  <title>${tipXml}</title>
  ${shapeSvg}
</g>`;
}