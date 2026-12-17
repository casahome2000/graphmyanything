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

const PLAN_SCHEDULE_LIMIT_MESSAGE =
  "Daily schedule limit reached for your plan (Free: 1 schedule; Pro: 100). " +
  "Delete an unused schedule or upgrade to Pro at graphmyanything.com.";

export function isPlanScheduleLimitError(err: HostedApiError): boolean {
  if (err.status !== 403) return false;
  const body = err.body;
  if (typeof body !== "object" || body === null) return false;
  if ((body as { code?: unknown }).code === "plan_schedule_limit") return true;
  const msg = (body as { error?: unknown }).error;
  return typeof msg === "string" && msg.includes("plan_schedule_limit");
}

export function formatScheduleApiError(err: unknown): string {
  if (err instanceof HostedApiError) {
    if (isPlanScheduleLimitError(err)) {
      return PLAN_SCHEDULE_LIMIT_MESSAGE;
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

const SENSITIVE_HEADER_NAMES = new Set([
  "authorization",
  "x-api-key",
  "api-key",
  "x-auth-token",
  "cookie",
]);

const SENSITIVE_HEADER_NAME_RE = /token|key|secret|auth/i;

/** True when the header value is only a `{{secret}}` placeholder (optional Bearer/Token/Basic prefix). */
export function scheduleHeaderUsesSecretPlaceholder(value: string): boolean {
  const trimmed = value.trim();
  if (trimmed === "{{secret}}") return true;
  return /^(Bearer|Token|Basic)\s+\{\{secret\}\}$/i.test(trimmed);
}

/** Redact stored header values that may contain literal tokens (not `{{secret}}` placeholders). */
export function redactScheduleHeaderValue(
  headerName: string,
  value: string,
): string {
  if (scheduleHeaderUsesSecretPlaceholder(value)) {
    return value;
  }
  const nameLower = headerName.toLowerCase();
  if (SENSITIVE_HEADER_NAMES.has(nameLower)) {
    return "[redacted]";
  }
  if (SENSITIVE_HEADER_NAME_RE.test(headerName)) {
    return "[redacted]";
  }
  if (/\bBearer\s+/i.test(value) || /\bBasic\s+/i.test(value)) {
    return "[redacted]";
  }
  return value;
}

function sanitizeScheduleHeaders(headers: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [name, raw] of Object.entries(headers)) {
    if (typeof raw === "string") {
      out[name] = redactScheduleHeaderValue(name, raw);
    } else {
      out[name] = sanitizeSchedulePayload(raw);
    }
  }
  return out;
}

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
      if (k === "has_secret") {
        out[k] = v;
        continue;
      }
      if (SECRET_KEY_RE.test(k)) continue;
      if (k === "headers" && v !== null && typeof v === "object" && !Array.isArray(v)) {
        out[k] = sanitizeScheduleHeaders(v as Record<string, unknown>);
        continue;
      }
      out[k] = sanitizeSchedulePayload(v);
    }
    return out as T;
  }
  if (typeof value === "string") {
    return redactSecretsInText(value) as T;
  }
  return value;
}