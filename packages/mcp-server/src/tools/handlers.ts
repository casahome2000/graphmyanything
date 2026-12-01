import {
  deletePoints,
  queryPoints,
  upsertPoints,
  type GmaDatabase,
  type MetricPoint,
} from "../db.js";
import { buildQueryPayload, parseRange } from "../vendor/core/query.js";
import { generateInsight } from "../lib/insight.js";
import { lttb, type DataPoint } from "../lib/lttb.js";
import {
  renderSvgChart,
  writeChartFile,
  type ChartLabelsMode,
  type ChartTheme,
} from "../lib/svg-chart.js";
import type { ChartToolArgs } from "../tool-schemas.js";
import { isChartType, type ChartType } from "../lib/chart-types.js";
import { renderSvgMultiSeriesChart } from "../lib/svg-chart-multi.js";
import type { ChartSeriesRenderInput } from "../lib/svg-chart-multi.js";
import { generateMultiSeriesInsight } from "../lib/multi-series-insight.js";
import {
  buildAlignedChartSeries,
  buildInsightSeriesInputs,
  chartTitleFromSeries,
  loadSeriesPoints,
  type ChartAlignMode,
} from "../lib/chart-series.js";
import {
  resolveSeriesFromToolArgs,
  safeChartFileStem,
  type SeriesInput,
} from "../lib/multi-metric.js";
import { HOSTED_CHART_URL_NOTE } from "../paths.js";
import { withTokensEstimate } from "../lib/tokens.js";
import {
  resolveTrackPoints,
  type RawTrackArgs,
} from "../lib/track-points-input.js";
import type { ChartRenderPolicy } from "../lib/chart-plan-gate.js";
import { chartTitleText } from "../vendor/core/chart-text.js";
import type { MultiChartRenderOptions } from "../lib/svg-chart-multi.js";
import { ChartWriteError } from "../lib/svg-chart.js";

export type InsightToolArgs = {
  metric?: string;
  metrics?: string[];
  series?: SeriesInput[];
  range?: string;
};

export type { ChartToolArgs };

function resolveChartAlign(args: ChartToolArgs): ChartAlignMode {
  if (args.align === "season" || args.x === "day_of_year") return "season";
  return "calendar";
}

function normalizeTags(tags?: Record<string, string>): Record<string, string> {
  return tags ?? {};
}

export function handleTrack(
  db: GmaDatabase,
  args: RawTrackArgs,
): { ok: true; metric: string; written: number; replaced: number } {
  const resolved = resolveTrackPoints(args);
  const now = Math.floor(Date.now() / 1000);
  const metric = resolved.metric.trim();
  if (!metric) throw new Error("metric is required");

  let toInsert: MetricPoint[] = [];
  if (resolved.points && resolved.points.length > 0) {
    toInsert = resolved.points.map((p) => ({
      ts: p.ts ?? now,
      value: p.value,
      tags: { ...normalizeTags(resolved.tags), ...normalizeTags(p.tags) },
    }));
  } else if (resolved.value != null) {
    toInsert = [
      {
        ts: now,
        value: resolved.value,
        tags: normalizeTags(resolved.tags),
      },
    ];
  } else {
    throw new Error("Provide value or points[]");
  }

  const { written, replaced } = upsertPoints(db, metric, toInsert);
  return withTokensEstimate({ ok: true as const, metric, written, replaced });
}

export type ForgetArgs = {
  metric: string;
  ts?: number;
  from?: number;
  to?: number;
  all?: boolean;
  confirm?: boolean;
};

export function validateForgetArgs(args: ForgetArgs): string {
  const metric = args.metric.trim();
  if (!metric) throw new Error("metric is required");

  if (args.all) {
    if (args.confirm !== true) {
      throw new Error(
        "Deleting all points for a metric requires confirm:true — call forget with { metric, all: true, confirm: true } only.",
      );
    }
    if (
      args.ts != null ||
      args.from != null ||
      args.to != null
    ) {
      throw new Error("Use all:true alone for whole-metric delete");
    }
  } else if (args.ts != null) {
    if (args.from != null || args.to != null || args.all) {
      throw new Error("Use ts alone for a single-point delete");
    }
  } else if (args.from != null || args.to != null) {
    if (args.from == null || args.to == null) {
      throw new Error("Range delete requires both from and to (Unix seconds)");
    }
    if (args.ts != null || args.all) {
      throw new Error("Use from+to alone for range delete");
    }
  } else {
    throw new Error(
      "Specify ts, from+to, or all:true with confirm:true for whole-metric delete",
    );
  }
  return metric;
}

export function handleForget(
  db: GmaDatabase,
  args: ForgetArgs,
): { ok: true; metric: string; deleted: number } {
  const metric = validateForgetArgs(args);

  const deleted = deletePoints(db, {
    metric,
    ts: args.ts,
    from: args.from,
    to: args.to,
    all: args.all,
  });
  return withTokensEstimate({ ok: true as const, metric, deleted });
}

const DEFAULT_LTTB = 50;

export function handleQuery(
  db: GmaDatabase,
  args: {
    metric: string;
    range?: string;
    token_budget?: number;
    points?: import("../lib/terse-summary.js").PointsArg;
    /** Hint that a chart tool call follows — used by points=auto. */
    also_chart?: boolean;
  },
): Record<string, unknown> {
  const metric = args.metric.trim();
  const { fromTs, toTs } = parseRange(args.range);
  const rows = queryPoints(db, metric, fromTs, toTs);
  const points: DataPoint[] = rows.map((r) => ({ ts: r.ts, value: r.value }));
  return buildQueryPayload(metric, points, args);
}

function renderChartSvg(
  titleText: string,
  series: ChartSeriesRenderInput[],
  args: ChartToolArgs,
  renderPolicy?: ChartRenderPolicy,
): string {
  const rawType = args.type ?? "line";
  const type: ChartType = isChartType(rawType) ? rawType : "line";
  const theme = args.theme ?? "dark";
  const labels = args.labels ?? "last";
  const wordmark = renderPolicy?.wordmark ?? true;
  const options: MultiChartRenderOptions = {
    xAxis: resolveChartAlign(args) === "season" ? "season" : "calendar",
    yLabel: args.y_label,
    wordmark,
    width: args.width,
    height: args.height,
    colors: args.colors,
  };
  if (series.length > 1 || resolveChartAlign(args) === "season") {
    return renderSvgMultiSeriesChart(
      titleText,
      series,
      type,
      theme,
      labels,
      options,
    );
  }
  const first = series[0];
  return renderSvgChart(
    titleText,
    first?.points ?? [],
    type,
    theme,
    labels,
    {
      rawTitle: true,
      yLabel: args.y_label,
      xAxis: options.xAxis,
      wordmark,
      width: args.width,
      height: args.height,
      color: args.color,
    },
  );
}

export function handleInsight(
  db: GmaDatabase,
  args: InsightToolArgs,
): ReturnType<typeof generateInsight> & { tokens_estimate: number } {
  const rangeLabel = args.range ?? "all";
  const series = resolveSeriesFromToolArgs(args);
  if (series.length === 1) {
    const metric = series[0]!.name;
    const { fromTs, toTs } = parseRange(args.range);
    const rows = queryPoints(db, metric, fromTs, toTs);
    const points: DataPoint[] = rows.map((r) => ({ ts: r.ts, value: r.value }));
    return withTokensEstimate(generateInsight(metric, points, rangeLabel));
  }

  const byMetric = loadSeriesPoints(db, series, args.range);
  const insightSeries = buildInsightSeriesInputs(series, byMetric, args.range);
  return withTokensEstimate(
    generateMultiSeriesInsight(rangeLabel, insightSeries),
  );
}

export function handleChart(
  db: GmaDatabase,
  args: ChartToolArgs,
  renderPolicy?: ChartRenderPolicy,
): {
  path: string;
  url: null;
  hosted_url_note: string;
  tokens_estimate: number;
} {
  let series = resolveSeriesFromToolArgs(args);
  if (
    renderPolicy?.maxSeries != null &&
    series.length > renderPolicy.maxSeries
  ) {
    series = series.slice(0, renderPolicy.maxSeries);
  }
  const theme = args.theme ?? "dark";
  const byMetric = loadSeriesPoints(db, series, args.range);
  if (renderPolicy?.readFromTs != null) {
    for (const name of Object.keys(byMetric)) {
      byMetric[name] = (byMetric[name] ?? []).filter(
        (p) => p.ts >= renderPolicy.readFromTs!,
      );
    }
  }
  const fallbackTitle = chartTitleFromSeries(series);
  const titleText = chartTitleText(args.title, fallbackTitle);
  const aligned = buildAlignedChartSeries(
    series,
    byMetric,
    args.range,
    theme,
    resolveChartAlign(args),
  );
  const svg = renderChartSvg(titleText, aligned, args, renderPolicy);
  let filePath: string;
  try {
    filePath = writeChartFile(safeChartFileStem(series), svg);
  } catch (err) {
    const msg =
      err instanceof ChartWriteError
        ? err.message
        : err instanceof Error
          ? err.message
          : "Chart file write failed";
    throw new Error(msg);
  }
  return withTokensEstimate({
    path: filePath,
    url: null as null,
    hosted_url_note: HOSTED_CHART_URL_NOTE,
  });
}