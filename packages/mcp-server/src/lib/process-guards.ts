/** Keep MCP stdio alive on unexpected errors — log to stderr only. */
export function installMcpProcessGuards(): void {
  process.on("unhandledRejection", (reason) => {
    console.error(
      "[graphmyanything-mcp] unhandledRejection:",
      reason instanceof Error ? reason.stack ?? reason.message : reason,
    );
  });
  process.on("uncaughtException", (err) => {
    console.error("[graphmyanything-mcp] uncaughtException:", err.stack ?? err);
  });
}