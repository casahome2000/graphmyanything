import { z } from "zod";
import type { HostedClient } from "../hosted/client.js";
import {
  SCHEDULE_METRIC_MAX_ERROR,
  SCHEDULE_METRIC_MAX_LEN,
} from "../lib/input-limits.js";
import {
  formatScheduleApiError,
  sanitizeSchedulePayload,
  throwScheduleRequiresHosted,
} from "../lib/schedule-hosted.js";
import { refreshToolRuntime } from "../lib/runtime-resolve.js";
import type { ToolRuntime } from "./runtime.js";

const httpExtractSchema = z.discriminatedUnion("type", [
  z
    .object({
      type: z.literal("jsonata"),
      expression: z.string().min(1),
    })
    .strict(),
  z
    .object({
      type: z.literal("regex"),
      pattern: z.string().min(1),
      group: z.number().int().optional(),
    })
    .strict(),
]);

const GITHUB_REPO_PATTERN = /^[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+$/;

const httpSourceConfigSchema = z
  .object({
    url: z
      .string()
      .url()
      .refine((u) => u.startsWith("https://"), { message: "url must be https://" }),
    method: z.enum(["GET", "POST"]).optional(),
    headers: z.record(z.string()).optional(),
    body: z.string().optional(),
    extract: httpExtractSchema,
  })
  .strict();

const githubRepoSourceConfigSchema = z
  .object({
    repo: z.string().regex(GITHUB_REPO_PATTERN, {
      message: 'repo must match "owner/name" (letters, digits, ., _, -)',
    }),
    field: z.enum(["stars", "forks", "open_issues", "watchers"]),
  })
  .strict();

const npmSourceConfigSchema = z
  .object({
    package: z.string().min(1),
  })
  .strict();

const pypiSourceConfigSchema = z
  .object({
    package: z.string().min(1),
    field: z.enum(["last_day", "last_week", "last_month"]).optional(),
  })
  .strict();

const scheduleMutateBaseSchema = z.object({
  metric: z.string().min(1).optional(),
  source_type: z
    .enum(["http", "github_repo", "npm_downloads", "pypi_downloads"])
    .optional(),
  source_config: z.record(z.unknown()).optional(),
  secret: z.string().optional(),
  cadence: z.literal("daily").optional(),
  run_now: z.boolean().optional(),
  id: z.string().min(1).optional(),
});

export const scheduleToolArgsSchema = z
  .object({
    action: z.enum(["test", "create", "list", "run", "pause", "resume", "delete"]),
  })
  .merge(scheduleMutateBaseSchema)
  .superRefine((data, ctx) => {
    const { action } = data;
    if (action === "list") return;

    if (["run", "pause", "resume", "delete"].includes(action)) {
      if (!data.id?.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `action "${action}" requires id`,
        });
      }
      return;
    }

    if (!data.source_type) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `action "${action}" requires source_type`,
      });
      return;
    }
    if (!data.source_config || typeof data.source_config !== "object") {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `action "${action}" requires source_config object`,
      });
      return;
    }

    if (action === "create") {
      if (!data.metric?.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'action "create" requires metric',
        });
      } else if (data.metric.length > SCHEDULE_METRIC_MAX_LEN) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: SCHEDULE_METRIC_MAX_ERROR,
        });
      }
    }

    const st = data.source_type;
    const cfg = data.source_config;
    const parsed =
      st === "http"
        ? httpSourceConfigSchema.safeParse(cfg)
        : st === "github_repo"
          ? githubRepoSourceConfigSchema.safeParse(cfg)
          : st === "npm_downloads"
            ? npmSourceConfigSchema.safeParse(cfg)
            : pypiSourceConfigSchema.safeParse(cfg);
    if (!parsed.success) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: parsed.error.issues.map((i) => i.message).join("; "),
      });
    }
  });

export type ScheduleToolArgs = z.infer<typeof scheduleToolArgsSchema>;

function validateSourceConfig(
  source_type: ScheduleToolArgs["source_type"] & string,
  source_config: Record<string, unknown>,
): Record<string, unknown> {
  if (source_type === "http") {
    return httpSourceConfigSchema.parse(source_config);
  }
  if (source_type === "github_repo") {
    return githubRepoSourceConfigSchema.parse(source_config);
  }
  if (source_type === "npm_downloads") {
    return npmSourceConfigSchema.parse(source_config);
  }
  return pypiSourceConfigSchema.parse(source_config);
}

async function hostedScheduleCall<T>(
  rt: ToolRuntime,
  run: (client: HostedClient) => Promise<T>,
): Promise<T> {
  if (rt.mode !== "hosted" || !rt.client) {
    throwScheduleRequiresHosted();
  }
  const client = rt.client!;
  try {
    return await run(client);
  } catch (err) {
    throw new Error(formatScheduleApiError(err));
  }
}

export async function runScheduleTool(
  rt: ToolRuntime,
  raw: unknown,
): Promise<Record<string, unknown>> {
  const args = scheduleToolArgsSchema.parse(raw);
  refreshToolRuntime(rt);
  if (rt.mode !== "hosted" || !rt.client) {
    throwScheduleRequiresHosted();
  }

  switch (args.action) {
    case "list": {
      const res = await hostedScheduleCall(rt, (c) => c.listSchedules());
      return sanitizeSchedulePayload(res) as Record<string, unknown>;
    }
    case "test": {
      const source_config = validateSourceConfig(
        args.source_type!,
        args.source_config as Record<string, unknown>,
      );
      const res = await hostedScheduleCall(rt, (c) =>
        c.testSchedule({
          source_type: args.source_type!,
          source_config,
          secret: args.secret,
        }),
      );
      return sanitizeSchedulePayload(res) as Record<string, unknown>;
    }
    case "create": {
      const source_config = validateSourceConfig(
        args.source_type!,
        args.source_config as Record<string, unknown>,
      );
      const res = await hostedScheduleCall(rt, (c) =>
        c.createSchedule({
          metric: args.metric!,
          source_type: args.source_type!,
          source_config,
          secret: args.secret,
          cadence: args.cadence,
          run_now: args.run_now,
        }),
      );
      return sanitizeSchedulePayload(res) as Record<string, unknown>;
    }
    case "run": {
      const res = await hostedScheduleCall(rt, (c) => c.runSchedule(args.id!));
      return sanitizeSchedulePayload(res) as Record<string, unknown>;
    }
    case "pause": {
      const res = await hostedScheduleCall(rt, (c) =>
        c.updateSchedule(args.id!, { enabled: false }),
      );
      return sanitizeSchedulePayload(res) as Record<string, unknown>;
    }
    case "resume": {
      const res = await hostedScheduleCall(rt, (c) =>
        c.updateSchedule(args.id!, { enabled: true }),
      );
      return sanitizeSchedulePayload(res) as Record<string, unknown>;
    }
    case "delete": {
      const res = await hostedScheduleCall(rt, (c) => c.deleteSchedule(args.id!));
      return sanitizeSchedulePayload(res) as Record<string, unknown>;
    }
    default: {
      const _exhaustive: never = args.action;
      throw new Error(`unsupported action ${_exhaustive}`);
    }
  }
}