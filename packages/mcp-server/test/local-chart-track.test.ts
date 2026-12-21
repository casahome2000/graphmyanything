import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { openDatabase } from "../src/db.js";
import { runChart, runQuery, runTrack, type ToolRuntime } from "../src/tools/runtime.js";

describe("local mode guard rails", () => {
  const envRestore: Record<string, string | undefined> = {};
  const dbPath = path.join(os.tmpdir(), `gma-local-guards-${process.pid}.db`);

  function setEnv(key: string, value: string | undefined): void {
    if (!(key in envRestore)) envRestore[key] = process.env[key];
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }

  afterEach(() => {
    for (const [key, val] of Object.entries(envRestore)) {
      if (val === undefined) delete process.env[key];
      else process.env[key] = val;
    }
    for (const key of Object.keys(envRestore)) delete envRestore[key];
    try {
      fs.unlinkSync(dbPath);
    } catch {
      /* ok */
    }
  });

  it("chart without share writes a local SVG file in local mode", async () => {
    setEnv("GRAPHMYANYTHING_API_KEY", undefined);
    setEnv("GMA_API_KEY", undefined);
    setEnv("GRAPHMYANYTHING_MODE", "local");
    const base = path.join(os.tmpdir(), `gma-local-chart-${Date.now()}`);
    const customDb = path.join(base, "metrics.db");
    setEnv("GRAPHMYANYTHING_DB_PATH", customDb);

    const db = openDatabase(customDb);
    const rt: ToolRuntime = { mode: "local", db, client: undefined };
    await runTrack(rt, {
      metric: "guard.chart",
      points: [{ ts: 1_700_000_000, value: 42 }],
    });
    const chart = await runChart(rt, { metric: "guard.chart" });
    expect(chart.url).toBeNull();
    expect(typeof chart.path).toBe("string");
    expect(fs.existsSync(chart.path as string)).toBe(true);
    db.close();
    fs.rmSync(base, { recursive: true, force: true });
  });

  it("renders the quick start SVG and recalls the same five values after reopening", async () => {
    const base = fs.mkdtempSync(path.join(os.tmpdir(), "gma-quickstart-"));
    const customDb = path.join(base, "metrics.db");
    setEnv("GRAPHMYANYTHING_MODE", "local");
    setEnv("GRAPHMYANYTHING_DB_PATH", customDb);
    setEnv("GRAPHMYANYTHING_CHARTS_DIR", path.join(base, "charts"));
    const metric = "demo.signups.count";
    const today = Math.floor(Date.now() / 86400000) * 86400;
    const points = [12, 18, 15, 24, 31].map((value, i) => ({ value, ts: today - (4 - i) * 86400 }));
    const rt: ToolRuntime = { mode: "local", db: openDatabase(customDb) };
    try {
      expect(await runTrack(rt, { metric, points })).toMatchObject({ written: 5 });
      const chart = await runChart(rt, { metric, type: "line", share: false });
      expect(chart.url).toBeNull();
      expect(fs.readFileSync(chart.path as string, "utf8")).toContain("<svg");
      rt.db.close();
      rt.db = openDatabase(customDb);
      const recall = await runQuery(rt, { metric, range: "7d", points: 0 });
      expect(recall.s).toMatchObject({ n: 5, mn: 12, mx: 31, l: 31 });
    } finally {
      rt.db.close();
      fs.rmSync(base, { recursive: true, force: true });
    }
  });

  it("millisecond track timestamps round-trip through query", async () => {
    const db = openDatabase(dbPath);
    const rt: ToolRuntime = { mode: "local", db, client: undefined };
    const sec = 1_700_000_000;
    await runTrack(rt, {
      metric: "guard.ms",
      points: [{ value: 99, ts: sec * 1000 }],
    });
    const q = await runQuery(rt, { metric: "guard.ms", range: "all", points: 0 });
    expect(q.s).toBeDefined();
    const summary = q.s as { n?: number };
    expect(summary.n).toBe(1);
    db.close();
  });
});