import { HostedApiError } from "../hosted/client.js";
import { GRAPHMYANYTHING_NPX_SYNC_CMD } from "./npx-package.js";
import { redactSecretsInText } from "./mask-secret.js";

export function scheduleRequiresHostedMessage(): string {
  return (
    "Managed daily auto-update schedules require a hosted GraphMyAnything account. " +
    `Run \`${GRAPHMYANYTHING_NPX_SYNC_CMD}\` or set GRAPHMYANYTHING_API_KEY / GMA_API_KEY, then retry schedule. ` +
    "Local-only mode cannot create or run server-side pollers."
  );
}

export function throwScheduleRequiresHosted(): never {
  throw new Error(scheduleRequiresHostedMessage());
}

export function formatScheduleApiError(err: unknown): string {
  if (err instanceof HostedApiError) {
    const body = err.body;
    if (
      err.status === 403 &&
      typeof body === "object" &&
      body !== null &&
      "error" in body &&
      String((body as { error: unknown }).error).includes("plan_schedule_limit")
    ) {
      return (
        "Daily schedule limit reached for your plan (Free: 1 schedule; Pro: 100). " +
        "Delete an unused schedule or upgrade to Pro at graphmyanything.com."
      );
    }
    if (err.status === 401) {
      return (
        "Not signed in to hosted GraphMyAnything (missing or invalid API key). " +
        `Run \`${GRAPHMYANYTHING_NPX_SYNC_CMD}\` and retry.`
      );
    }
    return redactSecretsInText(err.message);
  }
  if (err instanceof Error) {
    return redactSecretsInText(err.message);
  }
  return "schedule request failed";
}

const SECRET_KEY_RE = /secret/i;

/** Strip secrets from schedule API payloads before returning to agents. */
export function sanitizeSchedulePayload<T>(value: T): T {
  if (value === null || value === undefined) {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeSchedulePayload(item)) as T;
  }
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (SECRET_KEY_RE.test(k)) continue;
      out[k] = sanitizeSchedulePayload(v);
    }
    return out as T;
  }
  if (typeof value === "string") {
    return redactSecretsInText(value) as T;
  }
  return value;
}