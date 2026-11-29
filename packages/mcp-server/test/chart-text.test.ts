import { describe, expect, it } from "vitest";
import {
  chartTitleText,
  seriesLegendText,
} from "../src/vendor/core/chart-text.js";

describe("chart text sanitization", () => {
  it("caps title length and escapes legend XML", () => {
    const long = "x".repeat(200);
    expect(chartTitleText(`<bad> ${long}`, "fallback")).toHaveLength(120);
    expect(seriesLegendText("<script>", true)).toBe("&lt;script&gt;");
  });
});