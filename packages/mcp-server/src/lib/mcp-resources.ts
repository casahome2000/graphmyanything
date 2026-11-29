import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import {
  ErrorCode,
  McpError,
  ReadResourceRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import {
  CHART_GUIDE_CANONICAL,
  CHART_GUIDE_RESOURCE,
  USAGE_GUIDE_CANONICAL,
  USAGE_GUIDE_RESOURCE,
} from "./resource-guides.js";

const KNOWN_URI_HELP =
  "Known: graphmyanything://docs/usage-guide, graphmyanything://docs/chart-guide, gma://docs/usage-guide, gma://docs/chart-guide, or bare usage-guide / chart-guide.";

type GuideKey = "usage-guide" | "chart-guide";

const GUIDE_TEXT: Record<GuideKey, string> = {
  "usage-guide": USAGE_GUIDE_RESOURCE,
  "chart-guide": CHART_GUIDE_RESOURCE,
};

export function normalizeResourceReadUri(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const lower = trimmed.toLowerCase();
  if (lower === USAGE_GUIDE_CANONICAL.toLowerCase()) return USAGE_GUIDE_CANONICAL;
  if (lower === CHART_GUIDE_CANONICAL.toLowerCase()) return CHART_GUIDE_CANONICAL;
  if (lower === "usage-guide" || lower === "usage") return USAGE_GUIDE_CANONICAL;
  if (lower === "chart-guide" || lower === "chart") return CHART_GUIDE_CANONICAL;

  const aliasPairs: [string, string][] = [
    ["gma://docs/usage-guide", USAGE_GUIDE_CANONICAL],
    ["gma://docs/chart-guide", CHART_GUIDE_CANONICAL],
    ["gma://usage-guide", USAGE_GUIDE_CANONICAL],
    ["gma://chart-guide", CHART_GUIDE_CANONICAL],
    ["graphmyanything://usage-guide", USAGE_GUIDE_CANONICAL],
    ["graphmyanything://chart-guide", CHART_GUIDE_CANONICAL],
  ];
  for (const [alias, canon] of aliasPairs) {
    if (lower === alias.toLowerCase()) return canon;
  }

  try {
    const parsed = new URL(trimmed);
    return normalizeResourceReadUri(parsed.href);
  } catch {
    return null;
  }
}

function guideKeyForCanonical(uri: string): GuideKey | null {
  if (uri === USAGE_GUIDE_CANONICAL) return "usage-guide";
  if (uri === CHART_GUIDE_CANONICAL) return "chart-guide";
  return null;
}

function readGuideContents(uri: string) {
  const key = guideKeyForCanonical(uri);
  if (!key) return null;
  return {
    contents: [
      {
        uri,
        mimeType: "text/markdown" as const,
        text: GUIDE_TEXT[key],
      },
    ],
  };
}

export function registerGuideResources(server: McpServer): void {
  server.registerResource(
    "chart-guide",
    CHART_GUIDE_CANONICAL,
    {
      mimeType: "text/markdown",
      description:
        "When to pick line/bar/area, theme, labels, range, and season overlay for the chart tool",
    },
    async () => readGuideContents(CHART_GUIDE_CANONICAL)!,
  );

  server.registerResource(
    "usage-guide",
    USAGE_GUIDE_CANONICAL,
    {
      mimeType: "text/markdown",
      description:
        "When to track, query, insight, or chart — naming, idempotency, freshness, token hints",
    },
    async () => readGuideContents(USAGE_GUIDE_CANONICAL)!,
  );

  server.server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
    const resolved = normalizeResourceReadUri(request.params.uri);
    if (!resolved) {
      throw new McpError(
        ErrorCode.InvalidParams,
        `Unknown resource URI "${request.params.uri}". ${KNOWN_URI_HELP}`,
      );
    }
    const body = readGuideContents(resolved);
    if (!body) {
      throw new McpError(
        ErrorCode.InvalidParams,
        `Resource not found. ${KNOWN_URI_HELP}`,
      );
    }
    return body;
  });
}