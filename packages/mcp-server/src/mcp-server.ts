#!/usr/bin/env -S node --disable-warning=ExperimentalWarning
import "./bootstrap.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { openDatabase } from "./db.js";
import {
  CHART_GUIDE_RESOURCE,
  CHART_TOOL_DESCRIPTION,
} from "./lib/chart-guide.js";
import { registerGuideResources } from "./lib/mcp-resources.js";
import { installMcpProcessGuards } from "./lib/process-guards.js";
import { toolErrorPayload, wrapToolJson } from "./lib/mcp-tool-wrap.js";
import {
  MCP_SERVER_INSTRUCTIONS,
  USAGE_GUIDE_RESOURCE,
} from "./lib/usage-guide.js";
import {
  chartToolInputSchema,
  forgetToolInputSchema,
  FORGET_TOOL_DESCRIPTION,
  insightToolInputSchema,
  queryToolInputSchema,
  trackToolInputSchema,
  guideToolInputSchema,
} from "./tool-schemas.js";
import { readConfig } from "./config.js";
import { resolveApiKey } from "./mode.js";
import {
  runChart,
  runForget,
  runInsight,
  runQuery,
  runTrack,
  type ToolRuntime,
} from "./tools/runtime.js";

import { PACKAGE_VERSION } from "./version.js";

export async function startMcpServer(): Promise<void> {
  installMcpProcessGuards();
  const db = openDatabase();
  const config = readConfig();
  const forcedMode = process.env.GRAPHMYANYTHING_MODE?.trim().toLowerCase();
  if (forcedMode === "hosted" && !resolveApiKey(config)) {
    console.error(
      "Hosted mode requested but no API key found. Run `graphmyanything-mcp sync` or set GRAPHMYANYTHING_API_KEY.",
    );
    process.exit(1);
  }

  const rt: ToolRuntime = {
    mode: "local",
    db,
    client: undefined,
  };

  const server = new McpServer(
    {
      name: "graphmyanything",
      version: PACKAGE_VERSION,
    },
    { instructions: MCP_SERVER_INSTRUCTIONS },
  );

  registerGuideResources(server);

  server.registerTool(
    "track",
    {
      title: "Track",
      description:
        "Upsert by metric+ts; written/replaced counts. Free reads last 90d by point ts; send all points at once.",
      inputSchema: trackToolInputSchema,
    },
    wrapToolJson((args) => runTrack(rt, args)),
  );

  server.registerTool(
    "query",
    {
      title: "Query",
      description: "Summary + optional LTTB series.",
      inputSchema: queryToolInputSchema,
    },
    wrapToolJson((args) => runQuery(rt, args)),
  );

  server.registerTool(
    "insight",
    {
      title: "Insight",
      description: "Trend, anomalies, naive forecast.",
      inputSchema: insightToolInputSchema,
    },
    wrapToolJson((args) => runInsight(rt, args)),
  );

  server.registerTool(
    "forget",
    {
      title: "Forget",
      description: FORGET_TOOL_DESCRIPTION,
      inputSchema: forgetToolInputSchema,
    },
    wrapToolJson((args) => runForget(rt, args)),
  );

  server.registerTool(
    "chart",
    {
      title: "Chart",
      description: CHART_TOOL_DESCRIPTION,
      inputSchema: chartToolInputSchema,
    },
    wrapToolJson((args) => runChart(rt, args)),
  );

  server.registerTool(
    "guide",
    {
      title: "Guide",
      description:
        "Full usage or chart markdown (topic usage|chart; omit for both).",
      inputSchema: guideToolInputSchema,
    },
    async (args) => {
      try {
        const topic = args.topic;
        let text = "";
        if (topic === "chart") {
          text = CHART_GUIDE_RESOURCE;
        } else if (topic === "usage") {
          text = USAGE_GUIDE_RESOURCE;
        } else {
          text = `${USAGE_GUIDE_RESOURCE}\n\n---\n\n${CHART_GUIDE_RESOURCE}`;
        }
        return { content: [{ type: "text" as const, text }] };
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "guide failed";
        return toolErrorPayload(message);
      }
    },
  );

  const transport = new StdioServerTransport();
  await server.connect(transport);
}