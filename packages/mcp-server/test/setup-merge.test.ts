import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  mergeGraphmyanythingServer,
  type McpServerEntry,
} from "../src/setup/merge-config.js";
import { GRAPHMYANYTHING_NPX_PACKAGE } from "../src/lib/npx-package.js";

describe("mergeGraphmyanythingServer", () => {
  let tmp: string;
  let configPath: string;
  const entry: McpServerEntry = {
    command: "/usr/bin/npx",
    args: ["-y", GRAPHMYANYTHING_NPX_PACKAGE],
  };
  const read = () => fs.readFileSync(configPath, "utf8");
  const backups = () => fs.readdirSync(tmp).filter((f) => f.startsWith("mcp.json.bak-"));

  beforeEach(() => {
    tmp = fs.mkdtempSync(path.join(os.tmpdir(), "gma-merge-"));
    configPath = path.join(tmp, "mcp.json");
  });

  afterEach(() => {
    vi.useRealTimers();
    if (tmp) fs.rmSync(tmp, { recursive: true, force: true });
  });

  it.each(["cursor", "claude-desktop", "windsurf"] as const)(
    "preserves other servers and custom settings for %s, backing up only on change",
    (client) => {
      const other = { command: "echo", args: ["hello"] };
      const custom = { env: { COLOR: "blue" }, disabled: true };
      const original = JSON.stringify({
        preferences: { theme: "dark" },
        mcpServers: { other, graphmyanything: { ...custom, command: "old" } },
      });
      fs.writeFileSync(configPath, original);
      mergeGraphmyanythingServer(configPath, entry, client);
      mergeGraphmyanythingServer(configPath, entry, client);
      expect(JSON.parse(read())).toEqual({
        preferences: { theme: "dark" },
        mcpServers: { other, graphmyanything: { ...custom, ...entry } },
      });
      expect(backups()).toHaveLength(1);
      expect(fs.readFileSync(path.join(tmp, backups()[0]!), "utf8")).toBe(original);
    },
  );

  it("leaves a matching file byte-for-byte intact, including formatting", () => {
    const original = JSON.stringify({ mcpServers: { graphmyanything: entry } });
    fs.writeFileSync(configPath, original);
    mergeGraphmyanythingServer(configPath, entry);
    expect(read()).toBe(original);
    expect(backups()).toEqual([]);
  });

  it("keeps distinct backups even when two changes share a timestamp", () => {
    vi.useFakeTimers();
    fs.writeFileSync(configPath, "{}");
    mergeGraphmyanythingServer(configPath, entry);
    const previous = read();
    mergeGraphmyanythingServer(configPath, { ...entry, command: "/new/npx" });
    expect(backups().map((f) => fs.readFileSync(path.join(tmp, f), "utf8")).sort())
      .toEqual(["{}", previous].sort());
  });

  it("creates VS Code's profile servers map with stdio and no unnecessary backup", () => {
    mergeGraphmyanythingServer(configPath, entry, "vscode");
    mergeGraphmyanythingServer(configPath, entry, "vscode");
    expect(JSON.parse(read())).toEqual({ servers: { graphmyanything: { type: "stdio", ...entry } } });
    expect(backups()).toEqual([]);
  });

  it("moves only the misplaced VS Code entry, preserving inputs and both maps' settings", () => {
    const inputs = [{ id: "test", type: "promptString" }];
    const other = { command: "echo" };
    const env = { KEY: "${input:test}" };
    fs.writeFileSync(configPath, JSON.stringify({
      inputs,
      servers: { other, graphmyanything: { command: "old", cwd: "/tmp" } },
      mcpServers: { unrelated: other, graphmyanything: { command: "npx", env } },
    }));
    mergeGraphmyanythingServer(configPath, entry, "vscode");
    expect(JSON.parse(read())).toEqual({
      inputs,
      servers: { other, graphmyanything: { ...entry, type: "stdio", env, cwd: "/tmp" } },
      mcpServers: { unrelated: other },
    });
  });

  it("removes the obsolete VS Code map if the misplaced entry was its only server", () => {
    fs.writeFileSync(configPath, JSON.stringify({ mcpServers: { graphmyanything: entry } }));
    mergeGraphmyanythingServer(configPath, entry, "vscode");
    expect(JSON.parse(read())).toEqual({ servers: { graphmyanything: { ...entry, type: "stdio" } } });
    expect(backups()).toHaveLength(1);
  });

  it.each([
    "", "{", "{ // a comment\n}", '{"mcpServers":{},}', "null", "[]", '"text"',
    '{"mcpServers":null}', '{"mcpServers":[]}', '{"mcpServers":{"graphmyanything":"bad"}}',
    '{"mcpServers":{"graphmyanything":{"args":false}}}',
    '{"mcpServers":{"graphmyanything":{"url":"https://example.org"}}}',
    '{"mcpServers":{"graphmyanything":{"serverUrl":"https://example.org"}}}',
  ])("refuses to replace unsupported JSON: %j", (original) => {
    fs.writeFileSync(configPath, original);
    expect(() => mergeGraphmyanythingServer(configPath, entry)).toThrow(/mcp\.json unchanged.*retry setup/);
    expect(read()).toBe(original);
    expect(backups()).toEqual([]);
  });

  it("does not silently replace invalid UTF-8 inside a setting", () => {
    const bytes = Buffer.from('{"setting":"\xff"}', "latin1");
    fs.writeFileSync(configPath, bytes);
    expect(() => mergeGraphmyanythingServer(configPath, entry)).toThrow(/UTF-8/);
    expect(fs.readFileSync(configPath)).toEqual(bytes);
    expect(backups()).toEqual([]);
  });

  it.each([
    { servers: [] },
    { servers: { graphmyanything: null } },
    { mcpServers: false },
    {
      servers: { graphmyanything: { env: { COLOR: "red" } } },
      mcpServers: { graphmyanything: { env: { COLOR: "blue" } } },
    },
  ])("leaves malformed or conflicting VS Code maps intact: %j", (root) => {
    const original = JSON.stringify(root);
    fs.writeFileSync(configPath, original);
    expect(() => mergeGraphmyanythingServer(configPath, entry, "vscode")).toThrow(/unchanged/);
    expect(read()).toBe(original);
    expect(backups()).toEqual([]);
  });
});