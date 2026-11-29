import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { insertPoints, openDatabase } from "../src/db.js";
import {
  chartWordmarkFromHostedResponse,
  hostedChartLocalRenderPolicy,
} from "../src/lib/chart-plan-gate.js";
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

  it("sets wordmark false for Pro plan responses", () => {
    expect(chartWordmarkFromHostedResponse({ plan: "pro" })).toBe(false);
    expect(
      chartWordmarkFromHostedResponse({ chart_wordmark: false }),
    ).toBe(false);
    expect(chartWordmarkFromHostedResponse({ plan: "free" })).toBe(true);
    const policy = hostedChartLocalRenderPolicy({
      plan: "founding",
      chart_wordmark: false,
    });
    expect(policy.wordmark).toBe(false);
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

  it("omits wordmark when policy.wordmark is false", () => {
    const base = path.join(os.tmpdir(), `gma-wordmark-${Date.now()}`);
    const dbPath = path.join(base, "metrics.db");
    setEnv("GRAPHMYANYTHING_DB_PATH", dbPath);
    const db = openDatabase(dbPath);
    insertPoints(db, "m.with-mark", [{ ts: 1_700_000_000, value: 1, tags: {} }]);
    insertPoints(db, "m.no-mark", [{ ts: 1_700_000_000, value: 1, tags: {} }]);
    const withMark = handleChart(db, { metric: "m.with-mark" });
    const withoutMark = handleChart(
      db,
      { metric: "m.no-mark" },
      { wordmark: false },
    );
    expect(fs.readFileSync(withMark.path, "utf8")).toContain("graphmyanything");
    expect(fs.readFileSync(withoutMark.path, "utf8")).not.toContain(
      ">graphmyanything<",
    );
    db.close();
    fs.rmSync(base, { recursive: true, force: true });
  });
});