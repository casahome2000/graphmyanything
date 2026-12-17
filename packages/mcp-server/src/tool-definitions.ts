import type { ToolAnnotations } from "@modelcontextprotocol/sdk/types.js";

/** MCP tool annotations (hints for clients). */
export const GMA_READ_LOCAL_ANNOTATIONS: ToolAnnotations = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};

export const GMA_TRACK_ANNOTATIONS: ToolAnnotations = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};

export const GMA_FORGET_ANNOTATIONS: ToolAnnotations = {
  readOnlyHint: false,
  destructiveHint: true,
  idempotentHint: true,
  openWorldHint: false,
};

export const GMA_CHART_ANNOTATIONS: ToolAnnotations = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: true,
};

export const GMA_SCHEDULE_ANNOTATIONS: ToolAnnotations = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: false,
  openWorldHint: true,
};

export const TRACK_TOOL_DESCRIPTION =
  "Upsert time-series points (same metric+ts replaces). Bulk via points[], points_csv, or points_json in one call; optional tags. Use query, insight, or chart to read or visualize.";

export const QUERY_TOOL_DESCRIPTION =
  "Numeric summary (latest, min, max, mean, trend) and optional LTTB series within token_budget. Read-only; use chart for SVG and insight for prose analysis.";

export const INSIGHT_TOOL_DESCRIPTION =
  "Plain-English trend, anomalies, and naive forecast for tracked metric(s). Read-only; use query for numbers and chart for SVG.";

export const GUIDE_TOOL_DESCRIPTION =
  "Return markdown help (topic usage|chart|schedule; omit for all). Read-only docs.";

export { SCHEDULE_TOOL_DESCRIPTION } from "./lib/schedule-guide.js";