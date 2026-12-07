import { RANGE_DESCRIBE } from "./range.js";
import {
  CHART_TYPES,
  isChartType,
} from "../vendor/core/chart-types.js";

export { RANGE_DESCRIBE } from "./range.js";
export { CHART_TYPES, isChartType };

/** Full chart option guide — exposed as MCP resource `chart-guide`. */
export const CHART_GUIDE_RESOURCE = `# GraphMyAnything chart tool

## Choosing a chart (20 types)
All types render as pure SVG (default 640×320). Optional \`width\` (160–2400) and \`height\` (80–1600) scale layout and typography. Dense time-series types bucket or downsample so charts stay readable.

### Trend / time-series
- **line** — default; trends over time.
- **area** — line with filled area under the curve.
- **step** — stepped series (horizontal then vertical).
- **spline** — smooth curve through points.
- **sparkline** — minimal axes; compact line + end dot (great at small sizes).
- **scatter** — points only (multi-series uses distinct colors).
- **cumulative** — running total over time (filled + line).

### Comparison / categorical
- **bar** — vertical columns (≤120 buckets when dense).
- **grouped_bar** — side-by-side columns for 2–5 series (falls back to **bar** for one series).
- **stacked_bar** — stacked columns for 2–5 series (falls back to **bar** for one series).
- **horizontal_bar** — horizontal bars (≤30 rows when dense; value labels).
- **lollipop** — stem + dot (≤60 buckets when dense).
- **waterfall** — period deltas (green up, coral down; ≤40 steps when dense).

### Distribution / statistical
- **histogram** — value distribution (10–25 bins, Sturges rule).
- **boxplot** — quartiles + whiskers per time slice.
- **calendar_heatmap** — daily intensity grid (GitHub-style).

### Progress / KPI
- **kpi** — hero latest value + delta / % change + background sparkline.
- **gauge** — semi-circular gauge vs min..max (optional target from 2nd series when multi).
- **bullet** — actual bar + qualitative bands + target marker (2nd series = target).

### Cumulative / stacked
- **stacked_area** — stacked bands for 2–5 series (falls back to **area** for one series).

## Options
- **theme**: \`dark\` (default) or \`light\`.
- **labels**: \`last\` (default), \`none\`, \`extremes\`, \`all\`.
- **range**: \`${RANGE_DESCRIBE}\` (default \`all\`).
- **width** / **height**: optional pixel size (clamped); embedded sparklines often use ~320×80.
- **share**: omitted or \`true\` requests a hosted share URL (after sync); ignored in local-only mode except \`share: true\` prompts sign-in. Default is on when hosted, off when local.

## Multi-metric (2–5)
Use **one** of: \`metric\`, \`metrics\` (2–5 names), or \`series\` (2–5 entries). Set \`align: "season"\` or \`x: "day_of_year"\` to overlay years.

## Hosted URL morphing
Share links use \`https://graphmyanything.com/c/<hex-id>\`. Embed variants: \`.svg\`, \`.png\`, \`/svg\`, \`/png\`. Re-render respects stored chart options; Cloudinary-style paths such as \`/c/<id>/t_bar,w_800,h_400.svg\` accept \`t_<type>\` plus optional \`w_\` / \`h_\` when the share service enables morphing (same type vocabulary as this tool).

## Output
- **Local:** SVG path in the response.
- **Hosted:** local backup \`path\` plus share \`url\` when enabled.
`;

/** tools/list blurb — details via guide topic chart or chart-guide resource. */
export const CHART_TOOL_DESCRIPTION =
  "Render SVG chart(s) from stored metrics; optional hosted share URL. Twenty chart types; optional width, height, colors. Use for visuals; use query for numbers and insight for prose.";

export const CHART_TYPE_DESCRIBE = CHART_TYPES.join("|");

export const CHART_THEME_DESCRIBE = "dark|light";

export const CHART_LABELS_DESCRIBE = "none|last|extremes|all";