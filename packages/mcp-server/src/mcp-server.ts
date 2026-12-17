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
  scheduleToolInputSchema,
} from "./tool-schemas.js";
import {
  GMA_CHART_ANNOTATIONS,
  GMA_FORGET_ANNOTATIONS,
  GMA_READ_LOCAL_ANNOTATIONS,
  GMA_SCHEDULE_ANNOTATIONS,
  GMA_TRACK_ANNOTATIONS,
  GUIDE_TOOL_DESCRIPTION,
  INSIGHT_TOOL_DESCRIPTION,
  QUERY_TOOL_DESCRIPTION,
  SCHEDULE_TOOL_DESCRIPTION,
  TRACK_TOOL_DESCRIPTION,
} from "./tool-definitions.js";
import { SCHEDULE_GUIDE_RESOURCE } from "./lib/schedule-guide.js";
import { readConfig } from "./config.js";
import { resolveApiKey } from "./mode.js";
import {
  runChart,
  runForget,
  runInsight,
  runQuery,
  runSchedule,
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
      description: TRACK_TOOL_DESCRIPTION,
      inputSchema: trackToolInputSchema,
      annotations: GMA_TRACK_ANNOTATIONS,
    },
    wrapToolJson((args) => runTrack(rt, args)),
  );

  server.registerTool(
    "query",
    {
      title: "Query",
      description: QUERY_TOOL_DESCRIPTION,
      inputSchema: queryToolInputSchema,
      annotations: GMA_READ_LOCAL_ANNOTATIONS,
    },
    wrapToolJson((args) => runQuery(rt, args)),
  );

  server.registerTool(
    "insight",
    {
      title: "Insight",
      description: INSIGHT_TOOL_DESCRIPTION,
      inputSchema: insightToolInputSchema,
      annotations: GMA_READ_LOCAL_ANNOTATIONS,
    },
    wrapToolJson((args) => runInsight(rt, args)),
  );

  server.registerTool(
    "forget",
    {
      title: "Forget",
      description: FORGET_TOOL_DESCRIPTION,
      inputSchema: forgetToolInputSchema,
      annotations: GMA_FORGET_ANNOTATIONS,
    },
    wrapToolJson((args) => runForget(rt, args)),
  );

  server.registerTool(
    "chart",
    {
      title: "Chart",
      description: CHART_TOOL_DESCRIPTION,
      inputSchema: chartToolInputSchema,
      annotations: GMA_CHART_ANNOTATIONS,
    },
    wrapToolJson((args) => runChart(rt, args)),
  );

  server.registerTool(
    "schedule",
    {
      title: "Schedule",
      description: SCHEDULE_TOOL_DESCRIPTION,
      inputSchema: scheduleToolInputSchema,
      annotations: GMA_SCHEDULE_ANNOTATIONS,
    },
    wrapToolJson((args) => runSchedule(rt, args)),
  );

  server.registerTool(
    "guide",
    {
      title: "Guide",
      description: GUIDE_TOOL_DESCRIPTION,
      inputSchema: guideToolInputSchema,
      annotations: GMA_READ_LOCAL_ANNOTATIONS,
    },
    async (args) => {
      try {
        const topic = args.topic;
        let text = "";
        if (topic === "chart") {
          text = CHART_GUIDE_RESOURCE;
        } else if (topic === "usage") {
          text = USAGE_GUIDE_RESOURCE;
        } else if (topic === "schedule") {
          text = SCHEDULE_GUIDE_RESOURCE;
        } else {
          text = `${USAGE_GUIDE_RESOURCE}\n\n---\n\n${CHART_GUIDE_RESOURCE}\n\n---\n\n${SCHEDULE_GUIDE_RESOURCE}`;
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