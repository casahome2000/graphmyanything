import { z } from "zod";
import { CHART_TYPES, RANGE_DESCRIBE } from "./lib/chart-guide.js";
import {
  SCHEDULE_ACTION_DESCRIBE,
  SCHEDULE_SECRET_DESCRIBE,
  SCHEDULE_SOURCE_CONFIG_DESCRIBE,
  SCHEDULE_SOURCE_TYPE_DESCRIBE,
} from "./lib/schedule-guide.js";
import {
  METRIC_NAME_MAX_ERROR,
  METRIC_NAME_MAX_LEN,
  TRACK_BULK_TEXT_MAX_CHARS,
  TRACK_BULK_TEXT_MAX_ERROR,
  TRACK_MAX_POINTS_ERROR,
  TRACK_MAX_POINTS_PER_CALL,
} from "./lib/input-limits.js";

const chartTypeZodEnum = z.enum(
  CHART_TYPES as unknown as [string, ...string[]],
);

const metricNameSchema = z
  .string()
  .min(1)
  .max(METRIC_NAME_MAX_LEN, { message: METRIC_NAME_MAX_ERROR });
import {
  refineTrackBulkInput,
  type RawTrackArgs,
} from "./lib/track-points-input.js";
import { scheduleToolArgsSchema } from "./tools/schedule.js";

/** Zod shapes shared by MCP registration and schema validation tests. */
export const trackToolArgsSchema = z
  .object({
    metric: metricNameSchema,
    value: z.number().optional(),
    points: z
      .array(
        z.object({
          value: z.number(),
          ts: z.number().optional(),
          tags: z.record(z.string()).optional(),
        }),
      )
      .max(TRACK_MAX_POINTS_PER_CALL, { message: TRACK_MAX_POINTS_ERROR })
      .optional(),
    points_csv: z
      .string()
      .max(TRACK_BULK_TEXT_MAX_CHARS, { message: TRACK_BULK_TEXT_MAX_ERROR })
      .optional(),
    points_json: z
      .string()
      .max(TRACK_BULK_TEXT_MAX_CHARS, { message: TRACK_BULK_TEXT_MAX_ERROR })
      .optional(),
    tags: z.record(z.string()).optional(),
  })
  .superRefine((data, ctx) => {
    refineTrackBulkInput(data as RawTrackArgs, (message) => {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message });
    });
  });

export const queryToolArgsSchema = z.object({
  metric: metricNameSchema,
  range: z.string().optional(),
  token_budget: z.number().optional(),
  points: z.union([z.number().min(0), z.literal("auto")]).optional(),
  also_chart: z.boolean().optional(),
});

const seriesItemSchema = z.object({
  name: metricNameSchema,
  label: z.string().optional(),
  color: z.string().optional(),
});

function multiMetricRefine(
  data: {
    metric?: string;
    metrics?: string[];
    series?: z.infer<typeof seriesItemSchema>[];
  },
  ctx: z.RefinementCtx,
) {
  const hasMetric = Boolean(data.metric?.trim());
  const hasMetrics = (data.metrics?.length ?? 0) >= 2;
  const hasSeries = (data.series?.length ?? 0) >= 2;
  const modes = [hasMetric, hasMetrics, hasSeries].filter(Boolean).length;
  if (modes !== 1) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message:
        "Provide exactly one of: metric (single), metrics (2–5 names), or series (2–5 objects with name)",
    });
  }
}

export const insightToolArgsSchema = z
  .object({
    metric: metricNameSchema.optional(),
    metrics: z.array(metricNameSchema).min(2).max(5).optional(),
    series: z.array(seriesItemSchema).min(2).max(5).optional(),
    range: z.string().optional(),
  })
  .superRefine(multiMetricRefine);

export const chartToolArgsSchema = z
  .object({
    metric: metricNameSchema.optional(),
    metrics: z.array(metricNameSchema).min(2).max(5).optional(),
    series: z.array(seriesItemSchema).min(2).max(5).optional(),
    metric_labels: z.record(z.string()).optional(),
    range: z.string().optional(),
    type: chartTypeZodEnum.optional(),
    theme: z.enum(["dark", "light"]).optional(),
    labels: z.enum(["none", "last", "extremes", "all"]).optional(),
    align: z.enum(["calendar", "season"]).optional(),
    x: z.literal("day_of_year").optional(),
    title: z.string().optional(),
    y_label: z.string().optional(),
    width: z.number().int().min(160).max(2400).optional(),
    height: z.number().int().min(80).max(1600).optional(),
    color: z.string().optional(),
    colors: z.array(z.string()).min(1).max(5).optional(),
    share: z.boolean().optional(),
    include_embed: z.boolean().optional(),
  })
  .superRefine(multiMetricRefine);

export const FORGET_TOOL_DESCRIPTION =
  "Delete stored points by ts, from/to range, or whole metric (irreversible). Whole metric needs all:true and confirm:true.";

export const forgetToolArgsSchema = z.object({
  metric: metricNameSchema,
  ts: z.number().optional(),
  from: z.number().optional(),
  to: z.number().optional(),
  all: z.boolean().optional(),
  confirm: z.boolean().optional(),
});

export const guideToolArgsSchema = z.object({
  topic: z.enum(["usage", "chart", "schedule"]).optional(),
});

export type ChartToolArgs = z.infer<typeof chartToolArgsSchema>;

export const GMA_TOOL_ARG_SCHEMAS: Record<string, z.ZodTypeAny> = {
  track: trackToolArgsSchema,
  query: queryToolArgsSchema,
  insight: insightToolArgsSchema,
  chart: chartToolArgsSchema,
  forget: forgetToolArgsSchema,
  schedule: scheduleToolArgsSchema,
  guide: guideToolArgsSchema,
};

export const METRIC_NAME_DESCRIBE = "Metric name (namespace.metric.unit).";

export const trackToolInputSchema = {
  metric: metricNameSchema.describe(METRIC_NAME_DESCRIBE),
  value: z
    .number()
    .optional()
    .describe("Single live point (not with points[]/csv/json)."),
  points: z
    .array(
      z.object({
        value: z.number(),
        ts: z.number().optional(),
        tags: z.record(z.string()).optional(),
      }),
    )
    .max(TRACK_MAX_POINTS_PER_CALL, { message: TRACK_MAX_POINTS_ERROR })
    .optional()
    .describe(
      `All points in one call (max ${TRACK_MAX_POINTS_PER_CALL}); split larger backfills across multiple track calls.`,
    ),
  points_csv: z
    .string()
    .max(TRACK_BULK_TEXT_MAX_CHARS, { message: TRACK_BULK_TEXT_MAX_ERROR })
    .optional()
    .describe(
      `CSV with header ts,value[,tag cols]; max ${TRACK_MAX_POINTS_PER_CALL} data rows. One of points[]/csv/json only.`,
    ),
  points_json: z
    .string()
    .max(TRACK_BULK_TEXT_MAX_CHARS, { message: TRACK_BULK_TEXT_MAX_ERROR })
    .optional()
    .describe(
      `JSON array string; max ${TRACK_MAX_POINTS_PER_CALL} objects. One of points[]/csv/json only.`,
    ),
  tags: z
    .record(z.string())
    .optional()
    .describe("Tags for a single-value track; not merged into bulk points[] rows."),
};

export const guideToolInputSchema = {
  topic: z
    .enum(["usage", "chart", "schedule"])
    .optional()
    .describe("Topic: usage, chart, or schedule; omit for all guides."),
};

export const scheduleToolInputSchema = {
  action: z
    .enum(["test", "create", "list", "run", "pause", "resume", "delete"])
    .describe(SCHEDULE_ACTION_DESCRIBE),
  id: z.string().optional(),
  metric: metricNameSchema.optional().describe(METRIC_NAME_DESCRIBE),
  source_type: z
    .enum(["http", "github_repo", "npm_downloads", "pypi_downloads"])
    .optional()
    .describe(SCHEDULE_SOURCE_TYPE_DESCRIBE),
  source_config: z
    .record(z.unknown())
    .optional()
    .describe(SCHEDULE_SOURCE_CONFIG_DESCRIBE),
  secret: z.string().optional().describe(SCHEDULE_SECRET_DESCRIBE),
  cadence: z.literal("daily").optional(),
  run_now: z.boolean().optional(),
};

export const queryToolInputSchema = {
  metric: metricNameSchema.describe(METRIC_NAME_DESCRIBE),
  range: z.string().optional().describe(RANGE_DESCRIBE),
  token_budget: z
    .number()
    .optional()
    .describe("Max response JSON tokens (default 500)."),
  points: z
    .union([z.number().min(0), z.literal("auto")])
    .optional()
    .describe("LTTB series: omit/0 none, N cap, or auto."),
  also_chart: z
    .boolean()
    .optional()
    .describe("Include compact chart hint in response."),
};

const MULTI_METRICS_DESCRIBE = "2–5 names; not with metric.";
const MULTI_SERIES_DESCRIBE = "2–5 {name,label?,color?}; not with metric.";

export const insightToolInputSchema = {
  metric: z.string().optional().describe("Single metric."),
  metrics: z
    .array(z.string())
    .min(2)
    .max(5)
    .optional()
    .describe(MULTI_METRICS_DESCRIBE),
  series: z
    .array(seriesItemSchema)
    .min(2)
    .max(5)
    .optional()
    .describe(MULTI_SERIES_DESCRIBE),
  range: z.string().optional().describe(RANGE_DESCRIBE),
};

export const chartToolInputSchema = {
  metric: z.string().optional().describe("Single metric."),
  metrics: z
    .array(z.string())
    .min(2)
    .max(5)
    .optional()
    .describe(MULTI_METRICS_DESCRIBE),
  series: z
    .array(seriesItemSchema)
    .min(2)
    .max(5)
    .optional()
    .describe(MULTI_SERIES_DESCRIBE),
  metric_labels: z
    .record(z.string())
    .optional()
    .describe("Legend labels by metric name."),
  range: z.string().optional().describe(RANGE_DESCRIBE),
  type: chartTypeZodEnum
    .optional()
    .describe("Chart type (default line); guide topic chart lists all."),
  theme: z.enum(["dark", "light"]).optional().describe("dark (default) or light."),
  labels: z
    .enum(["none", "last", "extremes", "all"])
    .optional()
    .describe("Point labels (default last)."),
  align: z
    .enum(["calendar", "season"])
    .optional()
    .describe("Multi-series align: calendar or season."),
  x: z.literal("day_of_year").optional().describe("Day-of-year X axis."),
  title: z.string().optional().describe("Chart title."),
  y_label: z.string().optional().describe("Y-axis label."),
  width: z.number().int().min(160).max(2400).optional().describe("Width px (160–2400)."),
  height: z.number().int().min(80).max(1600).optional().describe("Height px (80–1600)."),
  color: z.string().optional().describe("Hex color #RRGGBB."),
  colors: z
    .array(z.string())
    .min(1)
    .max(5)
    .optional()
    .describe("Hex colors per series."),
  share: z
    .boolean()
    .optional()
    .describe(
      "Hosted share URL (default on when synced; local mode writes SVG only unless true).",
    ),
  include_embed: z.boolean().optional().describe("Hosted embed URLs if share on."),
};

export const forgetToolInputSchema = {
  metric: metricNameSchema.describe(METRIC_NAME_DESCRIBE),
  ts: z.number().optional().describe("Delete one point at Unix ts."),
  from: z.number().optional().describe("Range delete start (with to)."),
  to: z.number().optional().describe("Range delete end (with from)."),
  all: z
    .boolean()
    .optional()
    .describe("Delete every point for metric; requires confirm:true."),
  confirm: z
    .boolean()
    .optional()
    .describe("Must be true when all:true (whole-metric delete)."),
};