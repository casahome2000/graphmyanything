import { AGENT_MCP_GUARDRAIL } from "./agent-guardrail.js";

/** Condensed agent usage guide — MCP resource `usage-guide` (full doc: docs/agent-guide.md). */
export const USAGE_GUIDE_RESOURCE = `# GraphMyAnything — when to keep, store, update, use

**Build once. Ask forever.** Store time series locally; answer later from history in a few hundred tokens.

## Track (store / upsert)
- **Do:** numbers you will chart or compare again; anything over time; costly-to-fetch data.
- **Don't:** one-off constants, secrets, raw PII you would not store in a local log.
- **Names:** \`namespace.metric.unit\` (e.g. \`github.stars.modelcontextprotocol.servers\`). Use \`tags\` for dimensions.
- **Upsert:** \`track\` replaces an existing row with the same **metric + ts\` (returns \`written\` / \`replaced\`). Re-track at the same timestamp to correct a value.
- **Backfill:** send every point in **one** \`track\` call (\`points[]\`, \`points_csv\`, or \`points_json\`); no batching across calls.

## Forget (hard delete)
- **Always require \`metric\`.** Modes: \`ts\` (one point), \`from\`+\`to\` (inclusive range), or \`all:true\` + \`confirm:true\` (whole metric).
- Deletes are permanent. In **hosted** mode, \`forget\` removes data on the server and from local SQLite for the same filter.

## Hosted mode
- Enable with \`graphmyanything-mcp sync\` (no MCP config edits). After \`sync\` while the server is already running, retry the tool — mode picks up credentials on the next call. **Do not edit mcp.json**; just retry after \`sync\`.
- Optional: \`GRAPHMYANYTHING_API_KEY\` / \`GMA_API_KEY\`, or \`GRAPHMYANYTHING_MODE=local\` to force local-only.
- **Free:** query, insight, and chart reads only the **last 90 days by point timestamp**; older points stay stored but are hidden until **Pro**. Multi-metric charts need **Pro** (Free renders the first series only on charts).
- Writes mirror to local SQLite. Local points from before \`sync\` upload on \`sync\` (and when mode flips to hosted). \`chart\` can return share links: \`graphmyanything.com/c/<hex-id>\` (needs hosted; if unsigned-in, run \`sync\` and retry).

## Daily schedules (hosted)
- \`schedule\` runs **managed daily pollers** that append numbers to a metric — no agent cron scripts. **Hosted only** (not local-only).
- **Custom APIs / pages:** \`action: "test"\` with \`source_type: "http"\` + JSONata or regex \`extract\`, then \`action: "create"\` with the same config and \`metric\` (≤200 chars; runs once immediately unless \`run_now: false\`).
- **Presets:** \`github_repo\`, \`npm_downloads\`, \`pypi_downloads\` (\`guide\` topic \`schedule\` for shapes).
- **Limits:** Free = **1** daily schedule; Pro (**$9/mo**) = **100**. Optional \`secret\` for \`{{secret}}\` in headers — never echoed back.

## Query vs insight vs chart
| Need | Tool |
|------|------|
| Stats + optional series under budget | \`query\` (\`range\`: \`7d\`, \`14d\`, \`30d\`, \`90d\`, \`1y\`, \`all\`; \`points: 0\`; \`also_chart\` drops pts) |
| Plain English trend, anomalies, forecast | \`insight\` (same \`range\` values) |
| SVG for the user | \`chart\` — or \`guide\` topic \`chart\` for options |

## Token hints
- \`query\` + \`chart\` beat big JSON in chat; responses include \`tokens_estimate\` (chars÷4).

Use \`guide\` (topic \`usage\`, \`chart\`, or \`schedule\`) for full detail.
`;

/** Initialize \`instructions\` (~150 tokens, chars÷4). */
export const MCP_SERVER_INSTRUCTIONS = `${AGENT_MCP_GUARDRAIL} Metric names: namespace.metric.unit. Send ALL points in one track call (points[], points_csv, or points_json)—no batching. Free reads last 90 days by point timestamp (older stored, hidden until Pro). Multi-metric charts need Pro. Call guide (usage|chart|schedule) for more.`;

export const MCP_SERVER_INSTRUCTIONS_TOKEN_CAP = 150;

export function mcpInstructionsTokenEstimate(): number {
  return Math.ceil(MCP_SERVER_INSTRUCTIONS.length / 4);
}