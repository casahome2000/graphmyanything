import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { isDeepStrictEqual } from "node:util";
import type { McpClientId } from "./clients.js";

export type McpServerEntry = {
  command: string;
  args: string[];
};

export function backupConfigFile(configPath: string): string | undefined {
  if (!fs.existsSync(configPath)) return undefined;
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const bak = `${configPath}.bak-${stamp}-${randomUUID()}`;
  fs.copyFileSync(configPath, bak, fs.constants.COPYFILE_EXCL);
  return bak;
}

function configObject(value: unknown, field: string, configPath: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`Left ${configPath} unchanged. Make ${field} a JSON object and retry setup.`);
  }
  return value as Record<string, unknown>;
}

function readConfig(configPath: string): Record<string, unknown> {
  const contents = fs.readFileSync(configPath);
  let root: unknown;
  try {
    // Never replace undecodable bytes in an existing setting with a replacement character.
    const decoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
    root = JSON.parse(decoder.decode(contents));
  } catch {
    throw new Error(
      `Left ${configPath} unchanged. Setup requires valid JSON (UTF-8, no comments or trailing commas). ` +
        "Fix the file and retry setup, or add the server manually if using JSONC.",
    );
  }
  return configObject(root, "the config root", configPath);
}

function serverSettings(value: unknown, field: string, configPath: string) {
  const server = configObject(value, field, configPath);
  if (
    "url" in server ||
    "serverUrl" in server ||
    (server.type !== undefined && server.type !== "stdio") ||
    (server.command !== undefined && typeof server.command !== "string") ||
    (server.args !== undefined &&
      (!Array.isArray(server.args) || server.args.some((a) => typeof a !== "string")))
  ) {
    throw new Error(
      `Left ${configPath} unchanged. Review ${field}: setup only updates stdio servers ` +
        "with a command and string arguments. Rename or fix the entry and retry setup.",
    );
  }
  return server;
}

// Older setup versions used the portable key in VS Code's user-profile mcp.json.
function takeLegacySettings(
  root: Record<string, unknown>,
  current: Record<string, unknown> | undefined,
  configPath: string,
) {
  if (root.mcpServers === undefined) return;
  const old = configObject(root.mcpServers, "mcpServers", configPath);
  if (old.graphmyanything === undefined) return;

  const legacy = serverSettings(old.graphmyanything, "mcpServers.graphmyanything", configPath);
  for (const [field, value] of Object.entries(legacy)) {
    if (!current || field === "command" || field === "args") continue;
    if (Object.hasOwn(current, field) && !isDeepStrictEqual(current[field], value)) {
      throw new Error(
        `Left ${configPath} unchanged. Resolve conflicting graphmyanything settings ` +
          "in servers and mcpServers, then retry setup.",
      );
    }
  }
  delete old.graphmyanything;
  if (!Object.keys(old).length) delete root.mcpServers;
  return legacy;
}

export function mergeGraphmyanythingServer(
  configPath: string,
  entry: McpServerEntry,
  client?: McpClientId,
): Record<string, unknown> {
  const exists = fs.existsSync(configPath);
  const root = exists ? readConfig(configPath) : {};
  const vscode = client === "vscode";
  const key = vscode ? "servers" : "mcpServers";
  const servers = root[key] === undefined ? {} : configObject(root[key], key, configPath);
  const current = servers.graphmyanything === undefined
    ? undefined
    : serverSettings(servers.graphmyanything, `${key}.graphmyanything`, configPath);

  const legacy = vscode ? takeLegacySettings(root, current, configPath) : undefined;
  const next = {
    ...legacy,
    ...current,
    ...(vscode ? { type: "stdio" } : {}),
    command: entry.command,
    args: [...entry.args],
  };
  if (!legacy && isDeepStrictEqual(current, next)) return root;
  servers.graphmyanything = next;
  root[key] = servers;
  const contents = `${JSON.stringify(root, null, 2)}\n`;
  if (exists) backupConfigFile(configPath);
  else fs.mkdirSync(path.dirname(configPath), { recursive: true });
  fs.writeFileSync(configPath, contents, { flag: exists ? "w" : "wx" });
  return root;
}