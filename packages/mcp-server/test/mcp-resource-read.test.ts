import { spawn, spawnSync } from "node:child_process";
import { createInterface } from "node:readline";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { mcpSpawnEnv } from "./mcp-spawn-env.js";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const serverJs = path.join(root, "dist/index.js");

function rpcOnce(
  child: ReturnType<typeof spawn>,
  method: string,
  params: Record<string, unknown> = {},
): Promise<{ id?: number; result?: unknown; error?: { code: number; message: string } }> {
  const id = Math.floor(Math.random() * 1e9);
  return new Promise((resolve, reject) => {
    child.stdin!.write(
      JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n",
    );
    const rl = createInterface({ input: child.stdout! });
    const onLine = (line: string) => {
      try {
        const parsed = JSON.parse(line) as {
          id?: number;
          result?: unknown;
          error?: { code: number; message: string };
        };
        if (parsed.id === id) {
          rl.close();
          rl.off("line", onLine);
          resolve(parsed);
        }
      } catch (e) {
        rl.close();
        reject(e);
      }
    };
    rl.on("line", onLine);
  });
}

describe("MCP resources/read URI aliases", () => {
  beforeAll(() => {
    const build = spawnSync("npm", ["run", "build"], {
      cwd: root,
      stdio: "inherit",
    });
    if (build.status !== 0) throw new Error("build failed");
  });

  it.each([
    ["usage-guide"],
    ["graphmyanything://docs/chart-guide"],
    ["gma://docs/usage-guide"],
    ["gma://usage-guide"],
  ])("reads %s without Invalid URL", async (uri) => {
    const dbPath = path.join("/tmp", `gma-res-read-${process.pid}-${uri}.db`);
    const child = spawn(
      process.execPath,
      ["--disable-warning=ExperimentalWarning", serverJs],
      { env: mcpSpawnEnv("local", dbPath), stdio: ["pipe", "pipe", "pipe"] },
    );
    await rpcOnce(child, "initialize", {
      protocolVersion: "2024-11-05",
      capabilities: {},
      clientInfo: { name: "test", version: "0" },
    });
    child.stdin!.write(
      JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }) +
        "\n",
    );
    const res = await rpcOnce(child, "resources/read", { uri });
    expect(res.error).toBeUndefined();
    const text = (res.result as { contents: { text: string }[] }).contents[0]
      ?.text;
    expect(text?.length).toBeGreaterThan(50);
    child.stdin!.end();
    child.kill();
  });

  it("returns helpful error for unknown URI", async () => {
    const dbPath = path.join("/tmp", `gma-res-bad-${process.pid}.db`);
    const child = spawn(
      process.execPath,
      ["--disable-warning=ExperimentalWarning", serverJs],
      { env: mcpSpawnEnv("local", dbPath), stdio: ["pipe", "pipe", "pipe"] },
    );
    await rpcOnce(child, "initialize", {
      protocolVersion: "2024-11-05",
      capabilities: {},
      clientInfo: { name: "test", version: "0" },
    });
    child.stdin!.write(
      JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }) +
        "\n",
    );
    const res = await rpcOnce(child, "resources/read", { uri: "gma://nope" });
    expect(res.error?.message).toMatch(/graphmyanything:\/\/docs/);
    expect(res.error?.message).not.toMatch(/Invalid URL/i);
    child.stdin!.end();
    child.kill();
  });
});