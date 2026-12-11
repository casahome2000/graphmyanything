import {
  TRACK_MAX_POINTS_ERROR,
  TRACK_MAX_POINTS_PER_CALL,
} from "./input-limits.js";

export type TrackPointRow = {
  value: number;
  ts?: number;
  tags?: Record<string, string>;
};

/** Unix epoch seconds; values ≥ 1e12 are treated as milliseconds (hosted API parity). */
export function normalizeTrackUnixTs(ts: number): number {
  if (!Number.isFinite(ts)) {
    throw new Error(`Invalid ts: ${ts}`);
  }
  return ts >= 1e12 ? Math.floor(ts / 1000) : Math.floor(ts);
}

function parseTs(raw: string): number {
  const trimmed = raw.trim();
  if (!trimmed) throw new Error("ts is required in points row");
  if (/^-?\d+(\.\d+)?$/.test(trimmed)) {
    const n = Number(trimmed);
    if (!Number.isFinite(n)) throw new Error(`Invalid ts: ${raw}`);
    return normalizeTrackUnixTs(n);
  }
  const ms = Date.parse(trimmed);
  if (Number.isNaN(ms)) {
    throw new Error(`Invalid ts (use ISO-8601 or Unix seconds/ms): ${raw}`);
  }
  return Math.floor(ms / 1000);
}

function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!;
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else inQuotes = !inQuotes;
    } else if (ch === "," && !inQuotes) {
      out.push(cur);
      cur = "";
    } else cur += ch;
  }
  out.push(cur);
  return out.map((s) => s.trim());
}

export function parsePointsCsv(csv: string): TrackPointRow[] {
  const lines = csv
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (lines.length < 2) {
    throw new Error("points_csv needs a header row and at least one data row");
  }
  const header = splitCsvLine(lines[0]!).map((h) => h.toLowerCase());
  const tsIdx = header.indexOf("ts");
  const valueIdx = header.indexOf("value");
  if (tsIdx < 0 || valueIdx < 0) {
    throw new Error('points_csv header must include ts and value columns');
  }
  const tagCols: { idx: number; name: string }[] = header
    .map((name, idx) => ({ name, idx }))
    .filter(({ name, idx }) => idx !== tsIdx && idx !== valueIdx && name);

  const rows: TrackPointRow[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cells = splitCsvLine(lines[i]!);
    if (cells.length < header.length) {
      throw new Error(`points_csv row ${i + 1}: expected ${header.length} columns`);
    }
    const value = Number(cells[valueIdx]);
    if (!Number.isFinite(value)) {
      throw new Error(`points_csv row ${i + 1}: invalid value`);
    }
    const tags: Record<string, string> = {};
    for (const { idx, name } of tagCols) {
      const v = cells[idx];
      if (v != null && v !== "") tags[name] = v;
    }
    rows.push({
      ts: parseTs(cells[tsIdx] ?? ""),
      value,
      tags: Object.keys(tags).length > 0 ? tags : undefined,
    });
  }
  assertPointCount(rows.length, "points_csv");
  return rows;
}

function assertPointCount(count: number, source: string): void {
  if (count > TRACK_MAX_POINTS_PER_CALL) {
    throw new Error(`${source}: ${TRACK_MAX_POINTS_ERROR}`);
  }
}

export function parsePointsJson(jsonText: string): TrackPointRow[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error("points_json must be valid JSON array");
  }
  if (!Array.isArray(parsed)) {
    throw new Error("points_json must be a JSON array of {value, ts?, tags?}");
  }
  assertPointCount(parsed.length, "points_json");
  return parsed.map((row, i) => {
    if (typeof row !== "object" || row === null) {
      throw new Error(`points_json[${i}]: expected object`);
    }
    const o = row as Record<string, unknown>;
    const value = o.value;
    if (typeof value !== "number" || !Number.isFinite(value)) {
      throw new Error(`points_json[${i}]: value must be a number`);
    }
    let ts: number | undefined;
    if (o.ts != null) {
      if (typeof o.ts === "number") {
        ts = normalizeTrackUnixTs(o.ts);
      } else if (typeof o.ts === "string") {
        ts = parseTs(o.ts);
      } else {
        throw new Error(`points_json[${i}]: ts must be number or string`);
      }
    }
    let tags: Record<string, string> | undefined;
    if (o.tags != null) {
      if (typeof o.tags !== "object" || Array.isArray(o.tags)) {
        throw new Error(`points_json[${i}]: tags must be an object`);
      }
      tags = {};
      for (const [k, v] of Object.entries(o.tags as Record<string, unknown>)) {
        if (v != null) tags[k] = String(v);
      }
    }
    return { value, ts, tags };
  });
}

export type RawTrackArgs = {
  metric: string;
  value?: number;
  points?: TrackPointRow[];
  points_csv?: string;
  points_json?: string;
  tags?: Record<string, string>;
};

export function refineTrackBulkInput(
  data: RawTrackArgs,
  addIssue: (message: string) => void,
): void {
  const hasValue = data.value != null;
  const hasPoints = (data.points?.length ?? 0) > 0;
  const hasCsv = Boolean(data.points_csv?.trim());
  const hasJson = Boolean(data.points_json?.trim());
  const bulkCount = [hasPoints, hasCsv, hasJson].filter(Boolean).length;
  if (bulkCount > 1) {
    addIssue("Use exactly one of points[], points_csv, or points_json");
  }
  if (hasValue && bulkCount > 0) {
    addIssue("Do not combine value with points[], points_csv, or points_json");
  }
  if (!hasValue && bulkCount === 0) {
    addIssue("Provide value or exactly one of points[], points_csv, points_json");
  }
  if ((data.points?.length ?? 0) > TRACK_MAX_POINTS_PER_CALL) {
    addIssue(TRACK_MAX_POINTS_ERROR);
  }
}

function normalizeResolvedPoints(
  points: TrackPointRow[] | undefined,
): TrackPointRow[] | undefined {
  if (!points?.length) return points;
  return points.map((p) => ({
    ...p,
    ts: p.ts == null ? undefined : normalizeTrackUnixTs(p.ts),
  }));
}

export function resolveTrackPoints(args: RawTrackArgs): Omit<RawTrackArgs, "points_csv" | "points_json"> {
  const { points_csv, points_json, ...rest } = args;
  let resolved: Omit<RawTrackArgs, "points_csv" | "points_json">;
  if (rest.points?.length || rest.value != null || (!points_csv?.trim() && !points_json?.trim())) {
    resolved = rest;
  } else if (points_csv?.trim()) {
    resolved = { ...rest, points: parsePointsCsv(points_csv) };
  } else if (points_json?.trim()) {
    resolved = { ...rest, points: parsePointsJson(points_json) };
  } else {
    resolved = rest;
  }
  if (resolved.points?.length) {
    return { ...resolved, points: normalizeResolvedPoints(resolved.points)! };
  }
  return resolved;
}