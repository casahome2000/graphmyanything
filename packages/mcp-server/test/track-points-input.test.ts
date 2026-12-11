import { describe, expect, it } from "vitest";
import {
  TRACK_MAX_POINTS_PER_CALL,
  TRACK_MAX_POINTS_ERROR,
} from "../src/lib/input-limits.js";
import { trackToolArgsSchema } from "../src/tool-schemas.js";
import {
  parsePointsCsv,
  parsePointsJson,
  resolveTrackPoints,
} from "../src/lib/track-points-input.js";

describe("track bulk input", () => {
  it("parses points_csv with ISO ts and tag columns", () => {
    const rows = parsePointsCsv(
      "ts,value,region\n2024-01-01T00:00:00Z,10,us\n1700000000,20,eu",
    );
    expect(rows).toHaveLength(2);
    expect(rows[0]!.value).toBe(10);
    expect(rows[0]!.tags).toEqual({ region: "us" });
    expect(rows[1]!.ts).toBe(1700000000);
  });

  it("parses points_json array string", () => {
    const rows = parsePointsJson(
      '[{"value":1.5,"ts":100},{"value":2,"tags":{"k":"v"}}]',
    );
    expect(rows).toEqual([
      { value: 1.5, ts: 100, tags: undefined },
      { value: 2, ts: undefined, tags: { k: "v" } },
    ]);
  });

  it("resolveTrackPoints prefers csv over empty points", () => {
    const out = resolveTrackPoints({
      metric: "a.b",
      points_csv: "ts,value\n1,5",
    });
    expect(out.points).toEqual([{ ts: 1, value: 5, tags: undefined }]);
  });

  it("rejects points[] over the per-call limit in Zod", () => {
    const over = Array.from({ length: TRACK_MAX_POINTS_PER_CALL + 1 }, (_, i) => ({
      value: i,
    }));
    const parsed = trackToolArgsSchema.safeParse({
      metric: "test.limit",
      points: over,
    });
    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      expect(parsed.error.message).toMatch(String(TRACK_MAX_POINTS_PER_CALL));
    }
  });

  it("rejects points_csv with too many rows", () => {
    const rows = ["ts,value", ...Array.from({ length: TRACK_MAX_POINTS_PER_CALL + 1 }, (_, i) => `${i},1`)];
    expect(() => parsePointsCsv(rows.join("\n"))).toThrow(TRACK_MAX_POINTS_ERROR);
  });

  it("rejects points_json arrays over the limit before row validation", () => {
    const huge = `[${"{\"value\":1},".repeat(TRACK_MAX_POINTS_PER_CALL)}${"{\"value\":1}"}]`;
    expect(() => parsePointsJson(huge)).toThrow(TRACK_MAX_POINTS_ERROR);
  });

  it("normalizes millisecond ts in points[] to seconds", () => {
    const ms = 1_700_000_000_000;
    const out = resolveTrackPoints({
      metric: "a.b",
      points: [{ value: 7, ts: ms }],
    });
    expect(out.points![0]!.ts).toBe(1_700_000_000);
  });
});