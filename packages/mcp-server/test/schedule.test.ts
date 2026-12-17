import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { openDatabase } from "../src/db.js";
import { HostedApiError, HostedClient } from "../src/hosted/client.js";
import { scheduleToolArgsSchema } from "../src/tools/schedule.js";
import { resetRuntimeResolveCacheForTests } from "../src/lib/runtime-resolve.js";
import { runSchedule, type ToolRuntime } from "../src/tools/runtime.js";
import {
  formatScheduleApiError,
  isPlanScheduleLimitError,
  redactScheduleHeaderValue,
  sanitizeSchedulePayload,
} from "../src/lib/schedule-hosted.js";
import { createMockHostedApi } from "./hosted-mock.js";

describe("schedule sanitization and errors", () => {
  it("preserves has_secret while stripping secret fields", () => {
    const out = sanitizeSchedulePayload({
      schedule: {
        id: "s1",
        has_secret: true,
        secret_stored: "nope",
        source_config: { url: "https://x" },
      },
      secret: "gma_abc123secret",
    });
    expect((out as { schedule: { has_secret: boolean } }).schedule.has_secret).toBe(
      true,
    );
    expect(out).not.toHaveProperty("secret");
    expect(JSON.stringify(out)).not.toContain("secret_stored");
  });

  it("redacts literal tokens in source_config.headers", () => {
    const out = sanitizeSchedulePayload({
      schedules: [
        {
          source_config: {
            url: "https://api.example.com",
            headers: {
              Authorization: "Bearer gma_live_token_abc",
              "X-Custom": "ok-value",
              "X-Api-Key": "plain-key",
              "Placeholder-Auth": "Bearer {{secret}}",
            },
          },
        },
      ],
    }) as {
      schedules: {
        source_config: { headers: Record<string, string> };
      }[];
    };
    const headers = out.schedules[0].source_config.headers;
    expect(headers.Authorization).toBe("[redacted]");
    expect(headers["X-Api-Key"]).toBe("[redacted]");
    expect(headers["X-Custom"]).toBe("ok-value");
    expect(headers["Placeholder-Auth"]).toBe("Bearer {{secret}}");
  });

  it("redactScheduleHeaderValue keeps {{secret}} placeholders", () => {
    expect(redactScheduleHeaderValue("Authorization", "{{secret}}")).toBe(
      "{{secret}}",
    );
    expect(redactScheduleHeaderValue("Authorization", "Bearer {{secret}}")).toBe(
      "Bearer {{secret}}",
    );
    expect(redactScheduleHeaderValue("X-Access-Token", "Token {{secret}}")).toBe(
      "Token {{secret}}",
    );
    expect(redactScheduleHeaderValue("Authorization", "Bearer x")).toBe(
      "[redacted]",
    );
    expect(redactScheduleHeaderValue("X-My-Auth-Header", "live-token")).toBe(
      "[redacted]",
    );
    expect(redactScheduleHeaderValue("X-My-Auth-Header", "Token {{secret}}")).toBe(
      "Token {{secret}}",
    );
  });

  it("detects plan_schedule_limit by code", () => {
    const err = new HostedApiError("limit", 403, {
      error: "Daily schedule limit reached for your plan.",
      code: "plan_schedule_limit",
    });
    expect(isPlanScheduleLimitError(err)).toBe(true);
    expect(formatScheduleApiError(err)).toMatch(/Free: 1 schedule/);
  });
});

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

  it("rejects unknown source_config keys", () => {
    const parsed = scheduleToolArgsSchema.safeParse({
      action: "test",
      source_type: "npm_downloads",
      source_config: { package: "lodash", extra: true },
    });
    expect(parsed.success).toBe(false);
    expect(parsed.error?.issues[0]?.message).toMatch(/unrecognized/i);
  });

  it("rejects unknown keys nested in extract", () => {
    const parsed = scheduleToolArgsSchema.safeParse({
      action: "test",
      source_type: "http",
      source_config: {
        url: "https://api.example.com/v",
        extract: { type: "regex", pattern: "([0-9]+)", flags: "i" },
      },
    });
    expect(parsed.success).toBe(false);
    expect(parsed.error?.issues[0]?.message).toMatch(/unrecognized/i);
  });

  it("rejects invalid github_repo pattern and long metric", () => {
    expect(
      scheduleToolArgsSchema.safeParse({
        action: "create",
        metric: "m",
        source_type: "github_repo",
        source_config: { repo: "bad repo/name", field: "stars" },
      }).success,
    ).toBe(false);

    expect(
      scheduleToolArgsSchema.safeParse({
        action: "create",
        metric: "a".repeat(201),
        source_type: "npm_downloads",
        source_config: { package: "lodash" },
      }).success,
    ).toBe(false);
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
    expect(raw.ok).toBe(true);
    expect(raw.value).toBe(42);
    expect(JSON.stringify(raw)).not.toContain("gma_super_secret_token");
    expect(raw).not.toHaveProperty("secret");
    expect(raw).not.toHaveProperty("secret_echo");
    rt.db.close();
  });

  it("npm_downloads and pypi_downloads presets validate and create", async () => {
    const rt = hostedRt();
    const npm = await runSchedule(rt, {
      action: "create",
      metric: "npm.downloads.lodash",
      source_type: "npm_downloads",
      source_config: { package: "lodash" },
      run_now: false,
    });
    expect((npm.schedule as { source_type: string }).source_type).toBe(
      "npm_downloads",
    );
    expect(npm.initial_run).toBeUndefined();

    const pypi = await runSchedule(rt, {
      action: "create",
      metric: "pypi.downloads.requests",
      source_type: "pypi_downloads",
      source_config: { package: "requests", field: "last_week" },
    });
    expect((pypi.schedule as { id: string }).id).toMatch(/^sch_/);
    expect(pypi.initial_run).toEqual({ ok: true, value: 42 });
    rt.db.close();
  });

  it("create, list, run, pause, resume, delete lifecycle", async () => {
    const rt = hostedRt();
    const created = await runSchedule(rt, {
      action: "create",
      metric: "github.stars.demo",
      source_type: "github_repo",
      source_config: { repo: "octo/repo", field: "stars" },
    });
    const schedule = created.schedule as {
      id: string;
      enabled: boolean;
      has_secret?: boolean;
    };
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

  it("surfaces plan_schedule_limit on create (code field)", async () => {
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

  it("list redacts literal Authorization headers on schedules", async () => {
    const mock = await createMockHostedApi({ points: [], schedules: [] });
    const rt: ToolRuntime = {
      mode: "hosted",
      db: openDatabase(dbPath),
      client: new HostedClient({
        apiKey: "gma_test_key",
        baseUrl: mock.baseUrl,
      }),
    };
    await runSchedule(rt, {
      action: "create",
      metric: "api.metric",
      source_type: "http",
      source_config: {
        url: "https://api.example.com/v",
        extract: { type: "jsonata", expression: "n" },
        headers: { Authorization: "Bearer literal-token-xyz" },
      },
      secret: "stored",
      run_now: false,
    });
    const listed = await runSchedule(rt, { action: "list" });
    const sched = (listed.schedules as { source_config: { headers: Record<string, string> } }[])[0];
    expect(sched.source_config.headers.Authorization).toBe("[redacted]");
    const row = (listed.schedules as { has_secret?: boolean }[])[0];
    expect(row.has_secret).toBe(true);
    rt.db.close();
    await mock.close();
  });
});