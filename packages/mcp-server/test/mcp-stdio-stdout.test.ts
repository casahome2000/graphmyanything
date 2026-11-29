import { spawn, spawnSync } from "node:child_process";
import { createInterface } from "node:readline";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { openDatabase } from "../src/db.js";
import { handleTrack, handleChart } from "../src/tools/handlers.js";
import { mcpSpawnEnv } from "./mcp-spawn-env.js";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const serverJs = path.join(root, "dist/index.js");

describe("MCP stdio stdout", () => {
  beforeAll(() => {
    const build = spawnSync("npm", ["run", "build"], {
      cwd: root,
      stdio: "inherit",
    });
    if (build.status !== 0) throw new Error("build failed");
  });

  it("emits only JSON-RPC lines on stdout during tools/call chart", async () => {
    const dbPath = path.join(
      "/tmp",
      `gma-stdio-chart-${process.pid}-${Date.now()}.db`,
    );
    const db = openDatabase(dbPath);
    handleTrack(db, {
      metric: "demo.line",
      points: [{ ts: 1_700_000_000, value: 1 }],
    });
    handleChart(db, { metric: "demo.line", share: false });

    const child = spawn(
      process.execPath,
      ["--disable-warning=ExperimentalWarning", serverJs],
      { env: mcpSpawnEnv("local", dbPath), stdio: ["pipe", "pipe", "pipe"] },
    );
    const lines: string[] = [];
    const rl = createInterface({ input: child.stdout! });
    rl.on("line", (line) => lines.push(line));

    await new Promise<void>((resolve, reject) => {
      const id = 42;
      child.stdin!.write(
        JSON.stringify({
          jsonrpc: "2.0",
          id,
          method: "initialize",
          params: {
            protocolVersion: "2024-11-05",
            capabilities: {},
            clientInfo: { name: "test", version: "0" },
          },
        }) + "\n",
      );
      child.stdin!.write(
        JSON.stringify({
          jsonrpc: "2.0",
          method: "notifications/initialized",
        }) + "\n",
      );
      child.stdin!.write(
        JSON.stringify({
          jsonrpc: "2.0",
          id: id + 1,
          method: "tools/call",
          params: {
            name: "chart",
            arguments: { metric: "demo.line", share: false },
          },
        }) + "\n",
      );
      setTimeout(() => {
        child.kill();
        resolve();
      }, 3000);
    });

    expect(lines.length).toBeGreaterThan(0);
    for (const line of lines) {
      expect(() => JSON.parse(line)).not.toThrow();
      const msg = JSON.parse(line) as { jsonrpc?: string };
      expect(msg.jsonrpc).toBe("2.0");
    }
  });
});