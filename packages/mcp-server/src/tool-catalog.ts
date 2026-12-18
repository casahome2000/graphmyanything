/** MCP tools/list payload shape (for benchmarks and registration). */

import {
  CHART_TOOL_DESCRIPTION,
  CHART_TYPES,
  RANGE_DESCRIBE,
} from "./lib/chart-guide.js";
import {
  FORGET_TOOL_DESCRIPTION,
  METRIC_NAME_DESCRIBE,
} from "./tool-schemas.js";
import {
  SCHEDULE_ACTION_DESCRIBE,
  SCHEDULE_SECRET_DESCRIBE,
  SCHEDULE_SOURCE_CONFIG_DESCRIBE,
  SCHEDULE_SOURCE_TYPE_DESCRIBE,
  SCHEDULE_TOOL_DESCRIPTION,
} from "./lib/schedule-guide.js";
import {
  GUIDE_TOOL_DESCRIPTION,
  INSIGHT_TOOL_DESCRIPTION,
  QUERY_TOOL_DESCRIPTION,
  TRACK_TOOL_DESCRIPTION,
} from "./tool-definitions.js";

export type ToolDef = {
  name: string;
  title: string;
  description: string;
  inputSchema: Record<string, unknown>;
};

const MULTI_METRICS_DESCRIBE = "2–5 names; not with metric.";
const MULTI_SERIES_DESCRIBE = "2–5 {name,label?,color?}; not with metric.";

export const GMA_TOOL_CATALOG: ToolDef[] = [
  {
    name: "track",
    title: "Track",
    description: TRACK_TOOL_DESCRIPTION,
    inputSchema: {
      type: "object",
      properties: {
        metric: { type: "string", description: METRIC_NAME_DESCRIBE },
        value: {
          type: "number",
          description: "Single live point (not with points[]/csv/json).",
        },
        points: {
          type: "array",
          description:
            "All points in one call; do not batch across track calls.",
          items: {
            type: "object",
            properties: {
              value: { type: "number" },
              ts: { type: "number" },
              tags: { type: "object" },
            },
            required: ["value"],
          },
        },
        points_csv: {
          type: "string",
          description:
            "CSV with header ts,value[,tag cols]; ts ISO-8601 or Unix. One of points[]/csv/json only.",
        },
        points_json: {
          type: "string",
          description:
            "JSON array string [{value, ts?, tags?}]. One of points[]/csv/json only.",
        },
        tags: {
          type: "object",
          description:
            "Tags for a single-value track; not merged into bulk points[] rows.",
        },
      },
      required: ["metric"],
    },
  },
  {
    name: "query",
    title: "Query",
    description: QUERY_TOOL_DESCRIPTION,
    inputSchema: {
      type: "object",
      properties: {
        metric: { type: "string", description: METRIC_NAME_DESCRIBE },
        range: { type: "string", description: RANGE_DESCRIBE },
        token_budget: {
          type: "number",
          description: "Max response JSON tokens (default 500).",
        },
        points: {
          oneOf: [{ type: "number", minimum: 0 }, { type: "string", enum: ["auto"] }],
          description: "LTTB series: omit/0 none, N cap, or auto.",
        },
        also_chart: {
          type: "boolean",
          description: "Include compact chart hint in response.",
        },
      },
      required: ["metric"],
    },
  },
  {
    name: "insight",
    title: "Insight",
    description: INSIGHT_TOOL_DESCRIPTION,
    inputSchema: {
      type: "object",
      properties: {
        metric: { type: "string", description: "Single metric." },
        metrics: {
          type: "array",
          items: { type: "string" },
          description: MULTI_METRICS_DESCRIBE,
        },
        series: {
          type: "array",
          description: MULTI_SERIES_DESCRIBE,
        },
        range: { type: "string", description: RANGE_DESCRIBE },
      },
    },
  },
  {
    name: "forget",
    title: "Forget",
    description: FORGET_TOOL_DESCRIPTION,
    inputSchema: {
      type: "object",
      properties: {
        metric: { type: "string", description: METRIC_NAME_DESCRIBE },
        ts: { type: "number", description: "Delete one point at Unix ts." },
        from: { type: "number", description: "Range delete start (with to)." },
        to: { type: "number", description: "Range delete end (with from)." },
        all: {
          type: "boolean",
          description: "Delete every point for metric; requires confirm:true.",
        },
        confirm: {
          type: "boolean",
          description: "Must be true when all:true (whole-metric delete).",
        },
      },
      required: ["metric"],
    },
  },
  {
    name: "chart",
    title: "Chart",
    description: CHART_TOOL_DESCRIPTION,
    inputSchema: {
      type: "object",
      properties: {
        metric: { type: "string", description: "Single metric." },
        metrics: {
          type: "array",
          items: { type: "string" },
          description: MULTI_METRICS_DESCRIBE,
        },
        series: {
          type: "array",
          description: MULTI_SERIES_DESCRIBE,
        },
        metric_labels: {
          type: "object",
          additionalProperties: { type: "string" },
          description: "Legend labels by metric name.",
        },
        range: { type: "string", description: RANGE_DESCRIBE },
        type: {
          type: "string",
          enum: [...CHART_TYPES],
          description: "Chart type; guide topic chart.",
        },
        theme: {
          type: "string",
          enum: ["dark", "light"],
          description: "dark (default) or light.",
        },
        labels: {
          type: "string",
          enum: ["none", "last", "extremes", "all"],
          description: "Point labels (default last).",
        },
        align: {
          type: "string",
          enum: ["calendar", "season"],
          description: "Multi-series align: calendar or season.",
        },
        x: {
          type: "string",
          enum: ["day_of_year"],
          description: "Day-of-year X axis.",
        },
        title: { type: "string", description: "Chart title." },
        y_label: { type: "string", description: "Y-axis label." },
        width: {
          type: "number",
          minimum: 160,
          maximum: 2400,
          description: "Width px (160–2400).",
        },
        height: {
          type: "number",
          minimum: 80,
          maximum: 1600,
          description: "Height px (80–1600).",
        },
        color: { type: "string", description: "Hex color #RRGGBB." },
        colors: {
          type: "array",
          items: { type: "string" },
          description: "Hex colors per series.",
        },
        share: {
          type: "boolean",
          description:
            "Hosted share URL (default on when synced; local writes SVG only unless true).",
        },
        include_embed: {
          type: "boolean",
          description: "Hosted embed URLs if share on.",
        },
      },
    },
  },
  {
    name: "schedule",
    title: "Schedule",
    description: SCHEDULE_TOOL_DESCRIPTION,
    inputSchema: {
      type: "object",
      required: ["action"],
      properties: {
        action: {
          type: "string",
          enum: ["test", "create", "list", "run", "pause", "resume", "delete"],
          description: SCHEDULE_ACTION_DESCRIBE,
        },
        id: { type: "string" },
        metric: { type: "string", description: METRIC_NAME_DESCRIBE },
        source_type: {
          type: "string",
          enum: ["http", "github_repo", "npm_downloads", "pypi_downloads"],
          description: SCHEDULE_SOURCE_TYPE_DESCRIBE,
        },
        source_config: {
          type: "object",
          description: SCHEDULE_SOURCE_CONFIG_DESCRIBE,
        },
        secret: { type: "string", description: SCHEDULE_SECRET_DESCRIBE },
        cadence: { type: "string", enum: ["daily"] },
        run_now: { type: "boolean" },
      },
    },
  },
  {
    name: "guide",
    title: "Guide",
    description: GUIDE_TOOL_DESCRIPTION,
    inputSchema: {
      type: "object",
      properties: {
        topic: {
          type: "string",
          enum: ["usage", "chart", "schedule"],
          description: "Topic: usage, chart, or schedule; omit for all guides.",
        },
      },
    },
  },
];

export function gmaToolsListJson(): string {
  return JSON.stringify({ tools: GMA_TOOL_CATALOG });
}

export function gmaToolsListTokenEstimate(): number {
  return Math.ceil(gmaToolsListJson().length / 4);
}

export function gmaPerToolTokenEstimates(): Record<string, number> {
  const out: Record<string, number> = {};
  for (const tool of GMA_TOOL_CATALOG) {
    out[tool.name] = Math.ceil(JSON.stringify({ tools: [tool] }).length / 4);
  }
  return out;
}