/** MCP tools/list payload shape (for benchmarks and registration). */

import {
  CHART_TOOL_DESCRIPTION,
  CHART_TYPES,
  RANGE_DESCRIBE,
} from "./lib/chart-guide.js";
import { FORGET_TOOL_DESCRIPTION } from "./tool-schemas.js";

export type ToolDef = {
  name: string;
  title: string;
  description: string;
  inputSchema: Record<string, unknown>;
};

export const GMA_TOOL_CATALOG: ToolDef[] = [
  {
    name: "track",
    title: "Track",
    description:
      "Upsert by metric+ts; written/replaced counts. Free reads last 90d by point ts; send all points at once.",
    inputSchema: {
      type: "object",
      properties: {
        metric: { type: "string" },
        value: { type: "number" },
        points: {
          type: "array",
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
        points_csv: { type: "string" },
        points_json: { type: "string" },
        tags: { type: "object" },
      },
      required: ["metric"],
    },
  },
  {
    name: "query",
    title: "Query",
    description: "Summary + optional LTTB series.",
    inputSchema: {
      type: "object",
      properties: {
        metric: { type: "string" },
        range: { type: "string", description: RANGE_DESCRIBE },
        token_budget: { type: "number" },
        points: {
          oneOf: [{ type: "number", minimum: 0 }, { type: "string", enum: ["auto"] }],
        },
        also_chart: { type: "boolean" },
      },
      required: ["metric"],
    },
  },
  {
    name: "insight",
    title: "Insight",
    description: "Trend, anomalies, naive forecast.",
    inputSchema: {
      type: "object",
      properties: {
        metric: { type: "string" },
        metrics: { type: "array", items: { type: "string" } },
        series: { type: "array" },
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
        metric: { type: "string" },
        ts: { type: "number" },
        from: { type: "number" },
        to: { type: "number" },
        all: {
          type: "boolean",
          description: "Delete all points for metric; requires confirm:true.",
        },
        confirm: {
          type: "boolean",
          description: "Must be true when all:true.",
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
        metric: { type: "string" },
        metrics: { type: "array", items: { type: "string" } },
        series: { type: "array" },
        range: { type: "string", description: RANGE_DESCRIBE },
        type: { type: "string", enum: [...CHART_TYPES] },
        theme: { type: "string", enum: ["dark", "light"] },
        labels: { type: "string", enum: ["none", "last", "extremes", "all"] },
        align: { type: "string", enum: ["calendar", "season"] },
        x: { type: "string", enum: ["day_of_year"] },
        title: { type: "string" },
        y_label: { type: "string" },
        width: { type: "number", minimum: 160, maximum: 2400 },
        height: { type: "number", minimum: 80, maximum: 1600 },
        color: { type: "string" },
        colors: { type: "array", items: { type: "string" } },
        metric_labels: { type: "object", additionalProperties: { type: "string" } },
        share: { type: "boolean", description: "Hosted share url (default true)." },
        include_embed: { type: "boolean", description: "Hosted embed urls if true." },
      },
    },
  },
  {
    name: "guide",
    title: "Guide",
    description: "Full usage or chart markdown (topic usage|chart; omit for both).",
    inputSchema: {
      type: "object",
      properties: {
        topic: { type: "string", enum: ["usage", "chart"] },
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