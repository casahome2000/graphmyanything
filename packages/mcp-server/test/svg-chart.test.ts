import { describe, expect, it } from "vitest";
import type { DataPoint } from "../src/lib/lttb.js";
import {
  boxesOverlap,
  circleOverlapsBox,
  formatMarkerTooltip,
  formatXAxisTick,
  labelBoxForText,
  markerPointIndices,
  niceYAxisTicks,
  parseMarkerCircles,
  parseValueLabelBoxes,
  pickXAxisTicks,
  renderSvgChart,
  valueLabelIndicesForMode,
  xAxisTimeGranularity,
} from "../src/lib/svg-chart.js";
import { renderSvgMultiSeriesChart } from "../src/lib/svg-chart-multi.js";
import {
  CHART_TYPES,
  isChartType,
} from "../src/lib/chart-types.js";
import { sanitizeHexColor } from "../src/lib/chart-colors.js";

function planoPopulation29(): DataPoint[] {
  return Array.from({ length: 29 }, (_, i) => ({
    ts: Date.UTC(1995, 0, 1) / 1000 + i * 365 * 86_400,
    value: 184_600 + i * 4_000 + (i > 25 ? 108_000 : 0),
  }));
}

function githubStars4(): DataPoint[] {
  const base = Date.UTC(2025, 0, 6) / 1000;
  return [
    { ts: base, value: 92_120 },
    { ts: base + 7 * 86_400, value: 92_155 },
    { ts: base + 14 * 86_400, value: 92_190 },
    { ts: base + 21 * 86_400, value: 92_228 },
  ];
}

function series200(): DataPoint[] {
  const start = Date.UTC(2020, 0, 1) / 1000;
  return Array.from({ length: 200 }, (_, i) => ({
    ts: start + i * 86_400,
    value: 50 + Math.sin(i / 12) * 20 + i * 0.1,
  }));
}

function assertNoLabelOverlaps(svg: string): void {
  const labels = parseValueLabelBoxes(svg);
  const markers = parseMarkerCircles(svg);
  for (let i = 0; i < labels.length; i++) {
    for (let j = i + 1; j < labels.length; j++) {
      expect(boxesOverlap(labels[i], labels[j])).toBe(false);
    }
    for (const m of markers) {
      expect(circleOverlapsBox(m.cx, m.cy, m.r, labels[i])).toBe(false);
    }
  }
}

describe("xAxisTimeGranularity", () => {
  it("classifies multi-year as yearly", () => {
    expect(xAxisTimeGranularity(30 * 365 * 86_400)).toBe("yearly");
  });
  it("classifies monthly span", () => {
    expect(xAxisTimeGranularity(90 * 86_400)).toBe("monthly");
  });
  it("classifies daily span", () => {
    expect(xAxisTimeGranularity(14 * 86_400)).toBe("daily");
  });
  it("classifies intraday", () => {
    expect(xAxisTimeGranularity(6 * 3600)).toBe("intraday");
  });
});

describe("formatXAxisTick", () => {
  const y1995 = Date.UTC(1995, 0, 1) / 1000;
  const y2025 = Date.UTC(2025, 0, 1) / 1000;

  it("formats years for multi-year series", () => {
    const span = 30 * 365 * 86_400;
    expect(formatXAxisTick(y1995, span)).toBe("1995");
    expect(formatXAxisTick(y2025, span)).toBe("2025");
  });

  it("formats month/day for short spans", () => {
    const span = 10 * 86_400;
    const ts = Date.UTC(2024, 2, 15) / 1000;
    expect(formatXAxisTick(ts, span)).toMatch(/3\/15/);
  });

  it("formats times for intraday", () => {
    const span = 4 * 3600;
    const ts = Date.UTC(2024, 0, 1, 14, 30) / 1000;
    expect(formatXAxisTick(ts, span)).toBe("14:30");
  });
});

describe("formatMarkerTooltip", () => {
  it("uses year only for multi-year spans", () => {
    const ts = Date.UTC(1996, 0, 1) / 1000;
    const tip = formatMarkerTooltip(ts, 192_600, 30 * 365 * 86_400);
    expect(tip).toBe("1996 — 192.6k");
    expect(tip).not.toContain("UTC");
  });

  it("uses month day year for daily spans", () => {
    const ts = Date.UTC(1996, 6, 1) / 1000;
    const tip = formatMarkerTooltip(ts, 100, 14 * 86_400);
    expect(tip).toMatch(/Jul 1, 1996/);
    expect(tip).not.toContain("UTC");
  });
});

describe("pickXAxisTicks", () => {
  it("includes first and last and yields 5–8 ticks", () => {
    const ticks = pickXAxisTicks(1_700_000_000, 1_730_000_000, 520);
    expect(ticks[0]).toBe(1_700_000_000);
    expect(ticks[ticks.length - 1]).toBe(1_730_000_000);
    expect(ticks.length).toBeGreaterThanOrEqual(5);
    expect(ticks.length).toBeLessThanOrEqual(8);
  });

  it("uses exact point timestamps when n ≤ 12", () => {
    const base = Date.UTC(2025, 0, 6) / 1000;
    const pts: DataPoint[] = [0, 1, 2, 3].map((w) => ({
      ts: base + w * 7 * 86_400,
      value: 180 - w,
    }));
    const ticks = pickXAxisTicks(pts[0].ts, pts[3].ts, 520, pts);
    expect(ticks).toEqual(pts.map((p) => p.ts));
  });

  it("ends multi-year series on the last data timestamp", () => {
    const start = Date.UTC(1995, 0, 1) / 1000;
    const end = Date.UTC(2024, 0, 1) / 1000;
    const ticks = pickXAxisTicks(start, end, 520);
    expect(ticks[ticks.length - 1]).toBe(end);
    expect(formatXAxisTick(ticks[ticks.length - 1], end - start)).toBe("2024");
  });
});

describe("niceYAxisTicks", () => {
  it("uses k/M-friendly steps for github star counts", () => {
    const { ticks, y0, y1 } = niceYAxisTicks(92_120, 92_228, 5);
    expect(y0).toBeLessThanOrEqual(92_120);
    expect(y1).toBeGreaterThanOrEqual(92_228);
    const step = ticks[1] - ticks[0];
    expect(step).toBeGreaterThan(0);
    expect(step % 10).toBe(0);
  });

  it("uses k/M-friendly steps for large populations", () => {
    const { ticks, y0, y1 } = niceYAxisTicks(128_400, 297_100, 5);
    expect(y0).toBeLessThan(128_400);
    expect(y1).toBeGreaterThan(297_100);
    const step = ticks[1] - ticks[0];
    expect(step).toBeGreaterThanOrEqual(25_000);
    expect(step % 25_000).toBe(0);
  });
});

describe("markerPointIndices", () => {
  it("includes every index when n ≤ 60", () => {
    expect(markerPointIndices(29)).toHaveLength(29);
    expect(markerPointIndices(60)).toHaveLength(60);
  });

  it("thins markers above 60", () => {
    const idx = markerPointIndices(120);
    expect(idx.length).toBeLessThanOrEqual(61);
    expect(idx[0]).toBe(0);
    expect(idx[idx.length - 1]).toBe(119);
  });
});

describe("valueLabelIndicesForMode", () => {
  const pts: DataPoint[] = [
    { ts: 1, value: 100 },
    { ts: 2, value: 50 },
    { ts: 3, value: 200 },
    { ts: 4, value: 75 },
  ];

  it("last mode returns only final index", () => {
    expect(valueLabelIndicesForMode(pts, "last")).toEqual([3]);
  });

  it("all mode labels every point", () => {
    expect(valueLabelIndicesForMode(pts, "all")).toEqual([0, 1, 2, 3]);
  });

  it("extremes labels first, last, min, max for larger n", () => {
    const many: DataPoint[] = Array.from({ length: 30 }, (_, i) => ({
      ts: i,
      value: i === 5 ? 1 : i === 25 ? 999 : 50,
    }));
    const labels = valueLabelIndicesForMode(many, "extremes");
    expect(labels).toContain(0);
    expect(labels).toContain(29);
    expect(labels).toContain(5);
    expect(labels).toContain(25);
  });
});

describe("label collision safety", () => {
  it("Plano-shaped 29y series: no overlapping value labels or markers", () => {
    const svg = renderSvgChart(
      "city.plano.population",
      planoPopulation29(),
      "line",
      "light",
      "last",
    );
    const labels = parseValueLabelBoxes(svg);
    expect(labels.length).toBeLessThanOrEqual(1);
    assertNoLabelOverlaps(svg);
  });

  it("4-point github stars series (labels all)", () => {
    const svg = renderSvgChart(
      "github.stars.modelcontextprotocol.servers",
      githubStars4(),
      "line",
      "light",
      "all",
    );
    assertNoLabelOverlaps(svg);
  });

  it("200-point series (labels last default)", () => {
    const svg = renderSvgChart(
      "ops.latency.ms",
      series200(),
      "line",
      "dark",
      "last",
    );
    assertNoLabelOverlaps(svg);
    expect(markerPointIndices(200).length).toBeLessThan(200);
  });

  it("extremes mode avoids collisions on Plano series", () => {
    const svg = renderSvgChart(
      "city.plano.population",
      planoPopulation29(),
      "line",
      "dark",
      "extremes",
    );
    assertNoLabelOverlaps(svg);
  });
});

describe("renderSvgChart markup", () => {
  it("includes x-axis ticks, markers, and axis baseline", () => {
    const svg = renderSvgChart(
      "city.plano.population",
      planoPopulation29(),
      "line",
      "dark",
    );
    expect(svg).toContain("<title>");
    expect(svg).toMatch(/1995/);
    expect(svg).toMatch(/gma-marker-hit/);
    expect(svg.match(/gma-marker-hit/g)?.length).toBe(29);
  });

  it("labels each github stars point date on the x-axis when n ≤ 12", () => {
    const svg = renderSvgChart(
      "github.stars.modelcontextprotocol.servers",
      githubStars4(),
      "line",
      "light",
    );
    expect(svg).toContain("1/6");
    expect(svg).toContain("1/13");
    expect(svg).toContain("1/20");
    expect(svg).toContain("1/27");
  });

  it("tooltip on marker uses friendly year for Plano", () => {
    const svg = renderSvgChart(
      "city.plano.population",
      planoPopulation29(),
      "line",
      "light",
    );
    expect(svg).toMatch(/<title>1996 —/);
    expect(svg).not.toMatch(/UTC —/);
  });
});

describe("bar chart rendering", () => {
  function seriesPolylines(svg: string): number {
    return [
      ...svg.matchAll(/<polyline fill="none" stroke="[^"]+" stroke-width="2"/g),
    ].length;
  }

  function barSeriesRects(svg: string): number {
    return (svg.match(/<rect[^>]+opacity="0\.85"/g) ?? []).length;
  }

  const start = Date.UTC(2020, 0, 1) / 1000;

  it("type bar with 10 points uses rects only", () => {
    const pts = Array.from({ length: 10 }, (_, i) => ({
      ts: start + i * 86_400,
      value: 10 + i,
    }));
    const svg = renderSvgChart("m.bar", pts, "bar", "dark");
    expect(barSeriesRects(svg)).toBe(10);
    expect(seriesPolylines(svg)).toBe(0);
  });

  it("type bar with 200+ points buckets to ≤120 rects", () => {
    const svg = renderSvgChart("m.bar", series200(), "bar", "dark");
    const n = barSeriesRects(svg);
    expect(n).toBeGreaterThan(0);
    expect(n).toBeLessThanOrEqual(120);
    expect(seriesPolylines(svg)).toBe(0);
  });

  it("multi-series type bar uses grouped rects", () => {
    const ptsA = series200();
    const ptsB = series200().map((p, i) => ({
      ts: p.ts,
      value: p.value + 5 + (i % 3),
    }));
    const svg = renderSvgMultiSeriesChart(
      "multi",
      [
        { label: "a", color: "#7c3aed", points: ptsA },
        { label: "b", color: "#0ea5e9", points: ptsB },
      ],
      "bar",
      "dark",
      "none",
    );
    expect(barSeriesRects(svg)).toBeGreaterThan(0);
    expect(seriesPolylines(svg)).toBe(0);
  });
});

describe("chart wordmark option", () => {
  const pts = githubStars4();

  it("renderSvgChart shows brand text by default", () => {
    const svg = renderSvgChart("demo", pts, "line", "dark");
    expect(svg).toContain(">graphmyanything<");
  });

  it("renderSvgChart hides brand when wordmark is false", () => {
    const svg = renderSvgChart("demo", pts, "line", "dark", "last", {
      wordmark: false,
    });
    expect(svg).not.toContain(">graphmyanything<");
  });

  it("renderSvgMultiSeriesChart respects wordmark", () => {
    const series = [
      { label: "a", color: "#f00", points: pts },
      { label: "b", color: "#0f0", points: pts },
    ];
    expect(
      renderSvgMultiSeriesChart("t", series, "line", "dark", "none", {
        wordmark: true,
      }),
    ).toContain(">graphmyanything<");
    expect(
      renderSvgMultiSeriesChart("t", series, "line", "dark", "none", {
        wordmark: false,
        xAxis: "season",
      }),
    ).not.toContain(">graphmyanything<");
  });
});

describe("chart type registry", () => {
  it("exports 20 chart types", () => {
    expect(CHART_TYPES).toHaveLength(20);
    expect(isChartType("line")).toBe(true);
    expect(isChartType("not-a-chart")).toBe(false);
  });
});

const PRIMITIVE_HINTS: Partial<
  Record<(typeof CHART_TYPES)[number], RegExp>
> = {
  line: /<polyline/,
  area: /<path d="/,
  step: /<path d="M .* H /,
  spline: /<path d="M .* C /,
  sparkline: /<circle/,
  scatter: /<circle[^>]+r="3\.5"/,
  bar: /<rect[^>]+opacity="0\.85"/,
  grouped_bar: /<rect[^>]+opacity="0\.85"/,
  stacked_bar: /<rect[^>]+opacity="0\.85"/,
  horizontal_bar: /<rect[^>]+opacity="0\.85"/,
  lollipop: /<line[^>]+stroke-width="1\.5"/,
  histogram: /<rect[^>]+opacity="0\.85"/,
  boxplot: /<rect[^>]+stroke=/,
  calendar_heatmap: /<rect[^>]+rx="2"/,
  kpi: /font-weight="700"/,
  gauge: /<path d="M .* A /,
  bullet: /stroke="#f59e0b"/,
  stacked_area: /<path d="/,
  cumulative: /<path d="/,
  waterfall: /<rect[^>]+fill="#/,
};

describe.each(["dark", "light"] as const)("all chart types (%s)", (theme) => {
  for (const type of CHART_TYPES) {
    it(`single-series ${type} renders valid svg`, () => {
      const pts =
        type === "histogram"
          ? Array.from({ length: 40 }, (_, i) => ({
              ts: series200()[i]!.ts,
              value: 10 + (i % 7) * 3 + (i % 5) * 0.4,
            }))
          : series200().slice(0, 30);
      const svg = renderSvgChart("demo.metric", pts, type, theme, "none", {
        rawTitle: true,
        width: type === "sparkline" ? 320 : 640,
        height: type === "sparkline" ? 80 : 320,
      });
      expect(svg).toMatch(/^<svg xmlns/);
      expect(svg).toContain(`width="${type === "sparkline" ? 320 : 640}"`);
      const hint = PRIMITIVE_HINTS[type];
      if (hint) expect(svg).toMatch(hint);
    });
  }
});

describe("multi chart types", () => {
  const twoSeries = [
    { label: "a", color: "#7c3aed", points: series200() },
    {
      label: "b",
      color: "#0ea5e9",
      points: series200().map((p) => ({ ts: p.ts, value: p.value * 0.8 })),
    },
  ];

  it("grouped_bar and stacked_bar render rects", () => {
    for (const type of ["grouped_bar", "stacked_bar", "scatter"] as const) {
      const svg = renderSvgMultiSeriesChart(
        "multi",
        twoSeries,
        type,
        "dark",
        "none",
        { width: 800, height: 400 },
      );
      expect(svg).toMatch(/^<svg/);
      expect(svg).toContain('width="800"');
      if (type === "scatter") expect(svg).toMatch(/<circle/);
      else expect(svg).toMatch(/<rect[^>]+opacity="0\.85"/);
    }
  });
});

const GEOMETRY_MARKER_TYPES = [
  "horizontal_bar",
  "histogram",
  "boxplot",
  "calendar_heatmap",
  "waterfall",
  "bar",
  "lollipop",
] as const;

describe("chart hover markers", () => {
  const pts = series200().slice(0, 40);

  for (const type of GEOMETRY_MARKER_TYPES) {
    it(`${type} uses geometry gma-marker without stray cartesian hits`, () => {
      const svg = renderSvgChart("demo", pts, type, "dark", "none", {
        rawTitle: true,
      });
      expect(svg).toMatch(/class="gma-marker"/);
      expect(svg).not.toMatch(/gma-marker-hit/);
    });
  }

  for (const type of [
    "kpi",
    "gauge",
    "bullet",
  ] as const) {
    it(`${type} has no cartesian marker hits`, () => {
      const svg = renderSvgChart("demo", pts, type, "dark", "none", {
        rawTitle: true,
      });
      expect(svg).not.toMatch(/gma-marker-hit/);
    });
  }

  it("line uses cartesian gma-marker-hit overlays", () => {
    const svg = renderSvgChart("demo", pts, "line", "dark", "none", {
      rawTitle: true,
    });
    expect(svg).toMatch(/gma-marker-hit/);
  });

  it("cumulative markers use running-sum y positions", () => {
    const small = [
      { ts: 1_700_000_000, value: 10 },
      { ts: 1_700_086_400, value: 20 },
      { ts: 1_700_172_800, value: 5 },
    ];
    const svg = renderSvgChart("demo", small, "cumulative", "dark", "none", {
      rawTitle: true,
    });
    expect(svg).toMatch(/gma-marker-hit/);
    expect(svg).toContain("— 30");
    expect(svg).not.toContain("— 20 ·");
  });
});

describe("sanitizeHexColor and custom series colors", () => {
  it("accepts 3- and 6-digit hex", () => {
    expect(sanitizeHexColor("#10b981")).toBe("#10b981");
    expect(sanitizeHexColor("f00")).toBe("#ff0000");
  });

  it("rejects injection and invalid strings", () => {
    expect(sanitizeHexColor("red")).toBeUndefined();
    expect(sanitizeHexColor("#fff0000")).toBeUndefined();
    expect(sanitizeHexColor('"><script>')).toBeUndefined();
  });

  it("single-series color appears in SVG", () => {
    const svg = renderSvgChart(
      "demo",
      series200().slice(0, 10),
      "bar",
      "dark",
      "none",
      { rawTitle: true, color: "10b981" },
    );
    expect(svg).toContain("#10b981");
  });

  it("multi-series colors override palette", () => {
    const two = [
      { label: "a", color: "#000", points: series200().slice(0, 20) },
      {
        label: "b",
        color: "#000",
        points: series200()
          .slice(0, 20)
          .map((p) => ({ ts: p.ts, value: p.value * 0.5 })),
      },
    ];
    const svg = renderSvgMultiSeriesChart(
      "m",
      two,
      "grouped_bar",
      "dark",
      "none",
      { colors: ["#112233", "#445566"] },
    );
    expect(svg).toContain("#112233");
    expect(svg).toContain("#445566");
  });
});

describe("chart dimensions and edge cases", () => {
  it("clamps custom width/height", () => {
    const svg = renderSvgChart("m", githubStars4(), "line", "dark", "none", {
      width: 5000,
      height: 10,
    });
    expect(svg).toContain('width="2400"');
    expect(svg).toContain('height="80"');
  });

  it("empty series still returns svg", () => {
    const svg = renderSvgChart("m", [], "gauge", "light");
    expect(svg).toMatch(/No data/);
  });

  it("single point renders", () => {
    const svg = renderSvgChart(
      "m",
      [{ ts: 1_700_000_000, value: 42 }],
      "line",
      "dark",
    );
    expect(svg).toMatch(/<svg/);
  });
});

describe("labelBoxForText", () => {
  it("width scales with char count", () => {
    const short = labelBoxForText(100, 50, "middle", "1.0k", 9);
    const long = labelBoxForText(100, 50, "middle", "293.4k", 9);
    expect(long.x1 - long.x0).toBeGreaterThan(short.x1 - short.x0);
  });
});