import { describe, expect, it, vi } from "vitest";
import { CHART_TYPES } from "../src/lib/chart-guide.js";
import { chartToolArgsSchema } from "../src/tool-schemas.js";
import { HostedClient } from "../src/hosted/client.js";

describe("chartToolArgsSchema", () => {
  it("accepts every chart type plus size and color options", () => {
    for (const type of CHART_TYPES) {
      const parsed = chartToolArgsSchema.safeParse({ metric: "demo.m", type });
      expect(parsed.success, type).toBe(true);
    }
    const opts = chartToolArgsSchema.safeParse({
      metric: "demo.m",
      type: "sparkline",
      width: 320,
      height: 80,
      color: "#10b981",
      colors: ["#112233", "#445566"],
    });
    expect(opts.success).toBe(true);
  });
});

describe("HostedClient.chart", () => {
  it("forwards type, dimensions, and color query params to hosted chart API", async () => {
    let captured = "";
    const fetchImpl = vi.fn(async (url: string | URL | Request) => {
      captured = String(url);
      return new Response(
        JSON.stringify({ url: null, tokens_estimate: 1 }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    });
    const client = new HostedClient({
      apiKey: "gma_test",
      baseUrl: "http://127.0.0.1:9/api/v1",
      fetchImpl: fetchImpl as typeof fetch,
    });
    await client.chart({
      metric: "m",
      type: "waterfall",
      width: 800,
      height: 400,
      color: "#10b981",
      colors: ["#112233", "#445566"],
    });
    expect(captured).toContain("type=waterfall");
    expect(captured).toContain("width=800");
    expect(captured).toContain("height=400");
    expect(captured).toContain("color=%2310b981");
    expect(captured).toContain("colors=");
    expect(captured).toMatch(/colors=%5B/);
  });
});