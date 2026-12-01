import { RANGE_DESCRIBE } from "./range.js";

export { RANGE_DESCRIBE } from "./range.js";

/** Full chart option guide — exposed as MCP resource `chart-guide`. */
export const CHART_GUIDE_RESOURCE = `# GraphMyAnything chart tool

## Choosing a chart
- **line** (default): trends over time; use for most metrics.
- **bar**: compare categories or sparse periods; dense series are bucketed to at most 120 bars (never drawn as a line).
- **area**: same as line but fills under the curve to emphasize volume/magnitude.

## Options
- **theme**: \`dark\` (default) or \`light\` — match the host UI.
- **labels**: \`last\` (default, clean) — one end value beside the last point; \`none\` — no value labels; \`extremes\` — first/last/min/max when they fit without overlap; \`all\` — every point (small series only).
- **range**: same as query — \`${RANGE_DESCRIBE}\` (default \`all\`).
- **share**: default \`true\` in hosted mode; \`false\` skips the public URL (local \`path\` is still written).

## Multi-metric (2–5)
Use **one** of:
- \`metric\` — single series (unchanged).
- \`metrics\` — array of 2–5 metric names.
- \`series\` — array of \`{ name, label?, color? }\` (2–5 entries).

Multi charts share one time axis (aligned buckets), include a color legend, and use an accessible default palette. Set \`align: "season"\` (or \`x: "day_of_year"\`) to overlay multiple years on a shared month/day axis. Optional \`title\`, \`y_label\`, and per-series \`label\` / \`metric_labels\` customize the chart text.

## Output
- **Local mode:** SVG on disk; response includes \`path\`. \`url\` is null.
- **Hosted mode** (after \`sync\` or API key): \`path\` (local backup) plus \`url\` at \`https://graphmyanything.com/c/<hex-id>\` when \`share\` is not false. Set \`include_embed: true\` to add \`embed_svg\` / \`embed_png\` (and related snippets). Share pages support hover tooltips on markers in a browser.
`;

/** tools/list blurb — details via guide topic chart or chart-guide resource. */
export const CHART_TOOL_DESCRIPTION =
  "SVG; align:season overlays years on M/D axis. Multi (2–5) needs Pro. guide topic chart.";

export const CHART_TYPE_DESCRIBE = "line|bar|area";

export const CHART_THEME_DESCRIBE = "dark|light";

export const CHART_LABELS_DESCRIBE = "none|last|extremes|all";