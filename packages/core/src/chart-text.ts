import { escapeXml } from "./svg-chart.js";

const MAX_TITLE_LEN = 120;
const MAX_LABEL_LEN = 80;
const MAX_Y_LABEL_LEN = 48;

export function sanitizeChartText(
  raw: string | undefined,
  maxLen: number,
): string | undefined {
  if (raw == null) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  return trimmed.slice(0, maxLen);
}

export function chartTitleText(
  title: string | undefined,
  fallback: string,
): string {
  const custom = sanitizeChartText(title, MAX_TITLE_LEN);
  if (custom) return custom;
  return fallback.replace(/\./g, " · ");
}

export function seriesLegendText(label: string, useMetricFormat: boolean): string {
  const capped = sanitizeChartText(label, MAX_LABEL_LEN) ?? label;
  const display = useMetricFormat
    ? capped.replace(/\./g, " · ")
    : capped;
  return escapeXml(display);
}

export function chartYLabelText(raw: string | undefined): string | undefined {
  const t = sanitizeChartText(raw, MAX_Y_LABEL_LEN);
  return t ? escapeXml(t) : undefined;
}