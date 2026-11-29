/** Align local path SVG with hosted plan gates when the API returns them. */

export type ChartRenderPolicy = {
  maxSeries?: number;
  readFromTs?: number;
};

const PASS_THROUGH_KEYS = [
  "multi_compare_note",
  "history_note",
  "plan_gate",
  "outside_read_window",
] as const;

export function passthroughHostedChartPlanFields(
  remote: Record<string, unknown>,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of PASS_THROUGH_KEYS) {
    if (key in remote) out[key] = remote[key];
  }
  return out;
}

function readFromTsFromRemote(remote: Record<string, unknown>): number | undefined {
  if (typeof remote.read_from_ts === "number") {
    return remote.read_from_ts;
  }
  const orw = remote.outside_read_window;
  if (typeof orw === "object" && orw !== null) {
    const t = (orw as { read_from_ts?: unknown }).read_from_ts;
    if (typeof t === "number") return t;
  }
  const gate = remote.plan_gate;
  if (typeof gate === "object" && gate !== null) {
    const t = (gate as { read_from_ts?: unknown }).read_from_ts;
    if (typeof t === "number") return t;
  }
  return undefined;
}

function freeReadWindowDefaultFrom(): number {
  return Math.floor(Date.now() / 1000) - 90 * 86400;
}

export function hostedChartLocalRenderPolicy(
  remote: Record<string, unknown>,
): ChartRenderPolicy {
  const policy: ChartRenderPolicy = {};

  const note =
    typeof remote.multi_compare_note === "string"
      ? remote.multi_compare_note.trim()
      : "";
  const gate = remote.plan_gate;
  const gateText = typeof gate === "string" ? gate : "";
  const gateCode =
    typeof gate === "object" && gate !== null
      ? String((gate as { code?: unknown }).code ?? "")
      : "";

  if (
    note.length > 0 ||
    /multi/i.test(gateText) ||
    gateCode === "multi_metric" ||
    gateCode === "multi_compare"
  ) {
    policy.maxSeries = 1;
  }

  const hasHistory =
    typeof remote.history_note === "string" &&
    remote.history_note.trim().length > 0;
  const hasWindow =
    remote.outside_read_window != null ||
    /read|window|history/i.test(gateText) ||
    gateCode === "read_window" ||
    gateCode === "outside_read_window";

  if (hasHistory || hasWindow) {
    policy.readFromTs =
      readFromTsFromRemote(remote) ?? freeReadWindowDefaultFrom();
  }

  return policy;
}