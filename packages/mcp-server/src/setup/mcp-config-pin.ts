import fs from "node:fs";
import {
  clientConfigTarget,
  type McpClientId,
} from "./clients.js";
import { GRAPHMYANYTHING_NPX_PACKAGE } from "../lib/npx-package.js";

const PIN_RE = /graphmyanything-mcp@(\d+\.\d+\.\d+)/;

export function parsePinnedMcpPackageVersion(arg: string): string | null {
  const m = arg.match(PIN_RE);
  return m?.[1] ?? null;
}

export function semverLessThan(a: string, b: string): boolean {
  const pa = a.split(".").map((x) => Number.parseInt(x, 10));
  const pb = b.split(".").map((x) => Number.parseInt(x, 10));
  for (let i = 0; i < 3; i++) {
    const av = pa[i] ?? 0;
    const bv = pb[i] ?? 0;
    if (av < bv) return true;
    if (av > bv) return false;
  }
  return false;
}

export function findPinnedVersionInMcpConfig(root: unknown, client?: McpClientId): string | null {
  if (typeof root !== "object" || root === null) return null;
  const { servers, mcpServers } = root as {
    servers?: Record<string, unknown>;
    mcpServers?: Record<string, unknown>;
  };
  // Doctor knows the client. Ignore pins in inactive or obsolete sections.
  const gma = client
    ? (client === "vscode" ? servers : mcpServers)?.graphmyanything
    : servers?.graphmyanything ?? mcpServers?.graphmyanything;
  if (typeof gma !== "object" || gma === null) return null;
  const args = (gma as { args?: unknown }).args;
  if (!Array.isArray(args)) return null;
  for (const a of args) {
    if (typeof a === "string") {
      const v = parsePinnedMcpPackageVersion(a);
      if (v) return v;
    }
  }
  return null;
}

const JSON_CONFIG_CLIENTS: McpClientId[] = [
  "cursor",
  "windsurf",
  "claude-desktop",
  "vscode",
];

function mcpJsonConfigs() {
  return JSON_CONFIG_CLIENTS.flatMap((client) => {
    const target = clientConfigTarget(client);
    return target?.kind === "json-file" ? [{ client, configPath: target.path }] : [];
  });
}

export function mcpJsonConfigPaths(): string[] {
  return mcpJsonConfigs().map(({ configPath }) => configPath);
}

export async function fetchNpmLatestVersion(
  fetchImpl: typeof fetch = fetch,
): Promise<string | null> {
  try {
    const res = await fetchImpl(
      "https://registry.npmjs.org/graphmyanything-mcp/latest",
      { headers: { Accept: "application/vnd.npm.install-v1+json" } },
    );
    if (!res.ok) return null;
    const body = (await res.json()) as { version?: string };
    return typeof body.version === "string" ? body.version : null;
  } catch {
    return null;
  }
}

export async function doctorWarnIfPinnedBehindLatest(): Promise<void> {
  const latest = await fetchNpmLatestVersion();
  if (!latest) return;

  for (const { client, configPath } of mcpJsonConfigs()) {
    if (!fs.existsSync(configPath)) continue;
    let root: unknown;
    try {
      root = JSON.parse(fs.readFileSync(configPath, "utf8")) as unknown;
    } catch {
      continue;
    }
    const pinned = findPinnedVersionInMcpConfig(root, client);
    if (!pinned || !semverLessThan(pinned, latest)) continue;
    console.warn(
      `MCP config (${configPath}): pinned graphmyanything-mcp@${pinned} (npm latest ${latest}). ` +
        `Use ${GRAPHMYANYTHING_NPX_PACKAGE} in mcp.json and restart the MCP server in your client.`,
    );
  }
}