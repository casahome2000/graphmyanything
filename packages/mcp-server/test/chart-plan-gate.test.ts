import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { insertPoints, openDatabase } from "../src/db.js";
import { hostedChartLocalRenderPolicy } from "../src/lib/chart-plan-gate.js";
import { handleChart } from "../src/tools/handlers.js";

const envRestore: Record<string, string | undefined> = {};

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
});

describe("hostedChartLocalRenderPolicy", () => {
  it("limits multi series when multi_compare_note is set", () => {
    const policy = hostedChartLocalRenderPolicy({
      multi_compare_note: "Multi compare needs Pro.",
    });
    expect(policy.maxSeries).toBe(1);
  });

  it("applies read_from_ts from outside_read_window", () => {
    const policy = hostedChartLocalRenderPolicy({
      history_note: "Free: 90-day reads.",
      outside_read_window: { read_from_ts: 1_700_000_000 },
    });
    expect(policy.readFromTs).toBe(1_700_000_000);
  });
});

describe("handleChart plan parity", () => {
  it("renders only first series when maxSeries is 1", () => {
    const base = path.join(os.tmpdir(), `gma-plan-gate-${Date.now()}`);
    const dbPath = path.join(base, "metrics.db");
    setEnv("GRAPHMYANYTHING_DB_PATH", dbPath);
    const db = openDatabase(dbPath);
    insertPoints(db, "m.a", [{ ts: 1_700_000_000, value: 1, tags: {} }]);
    insertPoints(db, "m.b", [{ ts: 1_700_000_000, value: 2, tags: {} }]);
    const result = handleChart(
      db,
      { metrics: ["m.a", "m.b"] },
      { maxSeries: 1 },
    );
    const svg = fs.readFileSync(result.path, "utf8");
    expect(svg).not.toMatch(/m\.b/);
    db.close();
    fs.rmSync(base, { recursive: true, force: true });
  });
});