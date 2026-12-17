import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { openDatabase } from "../src/db.js";
import { HostedClient } from "../src/hosted/client.js";
import { scheduleToolArgsSchema } from "../src/tools/schedule.js";
import { resetRuntimeResolveCacheForTests } from "../src/lib/runtime-resolve.js";
import { runSchedule, type ToolRuntime } from "../src/tools/runtime.js";
import { sanitizeSchedulePayload } from "../src/lib/schedule-hosted.js";
import { createMockHostedApi } from "./hosted-mock.js";

describe("schedule tool", () => {
  let baseUrl: string;
  let close: () => Promise<void>;
  const dbPath = path.join(os.tmpdir(), `gma-sched-${Date.now()}.db`);

  beforeEach(async () => {
    process.env.GRAPHMYANYTHING_API_KEY = "gma_test_key";
    const mock = await createMockHostedApi({ points: [], schedules: [] });
    baseUrl = mock.baseUrl;
    close = mock.close;
    process.env.GRAPHMYANYTHING_API_BASE = baseUrl;
  });

  afterEach(async () => {
    await close();
    delete process.env.GRAPHMYANYTHING_API_BASE;
    delete process.env.GRAPHMYANYTHING_API_KEY;
    try {
      fs.unlinkSync(dbPath);
    } catch {
      /* ok */
    }
  });

  function hostedRt(): ToolRuntime {
    const db = openDatabase(dbPath);
    return {
      mode: "hosted",
      db,
      client: new HostedClient({ apiKey: "gma_test_key", baseUrl }),
    };
  }

  function localRt(): ToolRuntime {
    const db = openDatabase(dbPath);
    return { mode: "local", db };
  }

  const httpConfig = {
    url: "https://api.example.com/stats",
    extract: { type: "jsonata" as const, expression: "value" },
    headers: { Authorization: "Bearer {{secret}}" },
  };

  it("validates create requires metric and https url", () => {
    const bad = scheduleToolArgsSchema.safeParse({
      action: "create",
      source_type: "http",
      source_config: {
        url: "http://insecure.example",
        extract: { type: "jsonata", expression: "x" },
      },
      metric: "demo.stars",
    });
    expect(bad.success).toBe(false);

    const runNoId = scheduleToolArgsSchema.safeParse({ action: "run" });
    expect(runNoId.success).toBe(false);
  });

  it("rejects local-only mode with clear message", async () => {
    process.env.GRAPHMYANYTHING_MODE = "local";
    delete process.env.GRAPHMYANYTHING_API_KEY;
    resetRuntimeResolveCacheForTests();
    const rt = localRt();
    await expect(runSchedule(rt, { action: "list" })).rejects.toThrow(
      /hosted GraphMyAnything|Local-only/i,
    );
    rt.db.close();
    delete process.env.GRAPHMYANYTHING_MODE;
    process.env.GRAPHMYANYTHING_API_KEY = "gma_test_key";
    resetRuntimeResolveCacheForTests();
  });

  it("test action returns value and redacts secret in payload", async () => {
    const rt = hostedRt();
    const raw = await runSchedule(rt, {
      action: "test",
      source_type: "http",
      source_config: httpConfig,
      secret: "gma_super_secret_token",
    });
    const out = sanitizeSchedulePayload(raw);
    expect(out.ok).toBe(true);
    expect(out.value).toBe(42);
    expect(JSON.stringify(out)).not.toContain("gma_super_secret_token");
    expect(out).not.toHaveProperty("secret");
    expect(out).not.toHaveProperty("secret_echo");
    rt.db.close();
  });

  it("create, list, run, pause, resume, delete lifecycle", async () => {
    const rt = hostedRt();
    const created = await runSchedule(rt, {
      action: "create",
      metric: "github.stars.demo",
      source_type: "github_repo",
      source_config: { repo: "octo/repo", field: "stars" },
      run_now: true,
    });
    const schedule = created.schedule as { id: string; enabled: boolean };
    expect(schedule.id).toMatch(/^sch_/);
    expect(created.initial_run).toEqual({ ok: true, value: 42 });

    const listed = await runSchedule(rt, { action: "list" });
    expect(listed.limits).toEqual({ used: 1, max: 100, plan: "pro" });
    expect((listed.schedules as unknown[]).length).toBe(1);

    const ran = await runSchedule(rt, { action: "run", id: schedule.id });
    expect(ran.ok).toBe(true);
    expect(ran.value).toBe(99);

    const paused = await runSchedule(rt, { action: "pause", id: schedule.id });
    expect((paused.schedule as { enabled: boolean }).enabled).toBe(false);

    const resumed = await runSchedule(rt, { action: "resume", id: schedule.id });
    expect((resumed.schedule as { enabled: boolean }).enabled).toBe(true);

    const deleted = await runSchedule(rt, { action: "delete", id: schedule.id });
    expect(deleted).toEqual({ ok: true, id: schedule.id });

    const after = await runSchedule(rt, { action: "list" });
    expect((after.schedules as unknown[]).length).toBe(0);
    rt.db.close();
  });

  it("surfaces plan_schedule_limit on create", async () => {
    const mock = await createMockHostedApi({
      points: [],
      schedules: [
        {
          id: "sch_full",
          metric: "m",
          source_type: "npm_downloads",
          source_config: { package: "x" },
          enabled: true,
          cadence: "daily",
        },
      ],
      schedulePlanMax: 1,
    });
    const rt: ToolRuntime = {
      mode: "hosted",
      db: openDatabase(dbPath),
      client: new HostedClient({
        apiKey: "gma_test_key",
        baseUrl: mock.baseUrl,
      }),
    };
    await expect(
      runSchedule(rt, {
        action: "create",
        metric: "npm.downloads.pkg",
        source_type: "npm_downloads",
        source_config: { package: "lodash" },
      }),
    ).rejects.toThrow(/schedule limit|Free: 1/i);
    rt.db.close();
    await mock.close();
  });
});