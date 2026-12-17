import { describe, expect, it } from "vitest";
import {
  chartTypography,
  chartUniformScale,
} from "../src/vendor/core/chart-layout.js";
import type { DataPoint } from "../src/lib/lttb.js";
import {
  parseChartLabelFontSizes,
  parseValueLabelBoxes,
  renderSvgChart,
} from "../src/lib/svg-chart.js";
import { renderSvgMultiSeriesChart } from "../src/lib/svg-chart-multi.js";

const SIZES: { w: number; h: number }[] = [
  { w: 400, h: 240 },
  { w: 640, h: 320 },
  { w: 1200, h: 560 },
  { w: 1600, h: 900 },
];

function lineSeries(n: number): DataPoint[] {
  const start = Date.UTC(2024, 0, 1) / 1000;
  return Array.from({ length: n }, (_, i) => ({
    ts: start + i * 86_400,
    value: 1000 + i * 10,
  }));
}

function fiveSeries(): { label: string; color: string; points: DataPoint[] }[] {
  const colors = ["#3b82f6", "#14b8a6", "#f97316", "#a855f7", "#ec4899"];
  return colors.map((color, si) => ({
    label: `Series ${si + 1}`,
    color,
    points: lineSeries(40).map((p) => ({
      ts: p.ts + si * 7 * 86_400,
      value: p.value * (si + 1),
    })),
    customLabel: true,
  }));
}

function yAxisTickFontSizes(svg: string, chartWidth: number): number[] {
  const xMax = chartWidth * 0.2;
  const re =
    /<text x="([\d.]+)" y="[\d.]+" text-anchor="end" fill="[^"]*" font-size="([\d.]+)" font-family="ui-monospace,monospace"/g;
  const sizes: number[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(svg)) !== null) {
    if (Number(m[1]) <= xMax) sizes.push(Number(m[2]));
  }
  return sizes;
}

function legendSystemFontSizes(svg: string): number[] {
  const re =
    /<g role="list" aria-label="Chart legend">[\s\S]*?<\/g>/;
  const block = re.exec(svg)?.[0] ?? "";
  const inner =
    /font-size="([\d.]+)" font-family="system-ui,sans-serif"/g;
  const sizes: number[] = [];
  let m: RegExpExecArray | null;
  while ((m = inner.exec(block)) !== null) {
    sizes.push(Number(m[1]));
  }
  return sizes;
}

function assertWithinViewBox(svg: string, w: number, h: number): void {
  const nums =
    /(?:x|y|x1|y1|x2|y2|cx|cy)="(-?[\d.]+)"/g;
  let m: RegExpExecArray | null;
  while ((m = nums.exec(svg)) !== null) {
    const v = Number(m[1]);
    expect(v).toBeGreaterThanOrEqual(-2);
    expect(v).toBeLessThanOrEqual(Math.max(w, h) + 2);
  }
}

describe("chartUniformScale", () => {
  it("is 1 at baseline and increases for larger charts", () => {
    expect(chartUniformScale(640, 320)).toBeCloseTo(1, 5);
    expect(chartUniformScale(1200, 560)).toBeGreaterThan(1.5);
    expect(chartUniformScale(400, 240)).toBeGreaterThanOrEqual(0.65);
  });
});

describe("proportional SVG typography", () => {
  for (const { w, h } of SIZES) {
    it(`single-series line chart ${w}×${h} scales axis fonts`, () => {
      const svg = renderSvgChart(
        "metric.value",
        lineSeries(60),
        "line",
        "dark",
        "last",
        { width: w, height: h, yLabel: "Units" },
      );
      const typo = chartTypography(w, h);
      const axisSizes = yAxisTickFontSizes(svg, w);
      expect(axisSizes.length).toBeGreaterThan(0);
      for (const size of axisSizes) {
        expect(size).toBeCloseTo(typo.axis, 0);
        if (w >= 1200) {
          expect(size).toBeGreaterThan(10);
        }
      }
      if (w >= 1200) {
        expect(svg).not.toMatch(/font-size="10" font-family="ui-monospace/);
      }
      assertWithinViewBox(svg, w, h);
    });
  }

  it("multi-series legend fonts scale at 1200×560", () => {
    const w = 1200;
    const h = 560;
    const svg = renderSvgMultiSeriesChart(
      "Five agent orchestrators — GitHub stars",
      fiveSeries(),
      "line",
      "dark",
      "none",
      { width: w, height: h, yLabel: "GitHub stars" },
    );
    const typo = chartTypography(w, h);
    const legendSizes = legendSystemFontSizes(svg);
    expect(legendSizes.length).toBe(5);
    for (const size of legendSizes) {
      expect(size).toBeCloseTo(typo.legend, 0);
      expect(size).toBeGreaterThan(10);
    }
    const titleMatch = svg.match(
      /font-family="system-ui,sans-serif" font-size="([\d.]+)" font-weight="600"/,
    );
    expect(titleMatch).not.toBeNull();
    const titleSize = Number(titleMatch![1]);
    expect(titleSize).toBeCloseTo(typo.title, 0);
    expect(titleSize / legendSizes[0]!).toBeLessThan(2.5);
    assertWithinViewBox(svg, w, h);
  });

  it("value labels use scaled font and stay parseable", () => {
    const w = 1200;
    const h = 560;
    const svg = renderSvgChart(
      "m",
      lineSeries(30),
      "line",
      "dark",
      "extremes",
      { width: w, height: h },
    );
    const boxes = parseValueLabelBoxes(svg);
    expect(boxes.length).toBeGreaterThan(0);
    const typo = chartTypography(w, h);
    const valueSizes = parseChartLabelFontSizes(svg).filter(
      (s) => s > typo.axis,
    );
    expect(valueSizes.some((s) => s >= typo.valueLabel - 0.5)).toBe(true);
  });

  for (const type of ["bar", "histogram", "gauge", "kpi"] as const) {
    it(`chart type ${type} has no hardcoded 10px axis at large size`, () => {
      const pts = lineSeries(type === "histogram" ? 80 : 20);
      const svg = renderSvgChart("m", pts, type, "light", "none", {
        width: 1200,
        height: 560,
      });
      expect(svg).toMatch(/<svg/);
      if (type === "line" || type === "bar") {
        expect(svg).not.toContain('font-size="10"');
      }
      assertWithinViewBox(svg, 1200, 560);
    });
  }
});