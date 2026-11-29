import { describe, expect, it } from "vitest";
import { alignMetricsToSeason } from "../src/vendor/core/season-align.js";
import { renderSvgMultiSeriesChart } from "../src/vendor/core/svg-chart-multi.js";

const y2023 = (month: number, day: number) =>
  Date.UTC(2023, month - 1, day) / 1000;
const y2024 = (month: number, day: number) =>
  Date.UTC(2024, month - 1, day) / 1000;

describe("season chart overlay", () => {
  it("maps different calendar years to the same month/day axis", () => {
    const aligned = alignMetricsToSeason({
      season2023: [
        { ts: y2023(4, 1), value: 0.29 },
        { ts: y2023(10, 1), value: 0.31 },
      ],
      season2024: [
        { ts: y2024(4, 1), value: 0.285 },
        { ts: y2024(10, 1), value: 0.305 },
      ],
    });
    const a = aligned.pointsByMetric.season2023!;
    const b = aligned.pointsByMetric.season2024!;
    expect(a.map((p) => p.ts)).toEqual(b.map((p) => p.ts));
    expect(a[0]!.ts).toBe(b[0]!.ts);
  });

  it("SVG season axis uses month/day labels, not year-stacked timestamps", () => {
    const season = alignMetricsToSeason({
      a: [{ ts: y2023(6, 15), value: 1 }],
      b: [{ ts: y2024(6, 15), value: 2 }],
    });
    const svg = renderSvgMultiSeriesChart(
      "Overlay",
      [
        {
          label: "2023",
          color: "#f00",
          points: season.pointsByMetric.a!,
          customLabel: true,
        },
        {
          label: "2024",
          color: "#0f0",
          points: season.pointsByMetric.b!,
          customLabel: true,
        },
      ],
      "line",
      "dark",
      "none",
      { xAxis: "season" },
    );
    expect(svg).toContain("6/15");
    expect(svg.match(/<polyline/g)?.length).toBe(2);
  });
});