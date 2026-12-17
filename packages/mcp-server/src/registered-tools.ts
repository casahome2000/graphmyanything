/**
 * MCP tool names as registered in mcp-server.ts — keep registerTool() calls aligned.
 */
export const REGISTERED_MCP_TOOL_NAMES = [
  "track",
  "query",
  "insight",
  "forget",
  "chart",
  "schedule",
  "guide",
] as const;

export type RegisteredMcpToolName = (typeof REGISTERED_MCP_TOOL_NAMES)[number];