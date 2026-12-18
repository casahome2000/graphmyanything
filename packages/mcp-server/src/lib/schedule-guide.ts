/** Daily auto-update schedules — MCP guide topic `schedule` and docs companion. */
export const SCHEDULE_GUIDE_RESOURCE = `# GraphMyAnything — daily auto-update schedules

**Hosted only.** The \`schedule\` tool polls a number once per day and appends it to your metric via \`track\` — no cron scripts or Python pollers in your agent loop.

## Workflow (custom HTTP / webpages)
1. **Test extraction:** \`schedule\` with \`action: "test"\`, \`source_type: "http"\`, and \`source_config\` (\`url\` https-only, optional \`method\`/\`headers\`/\`body\`, plus \`extract\`).
2. Confirm \`ok: true\` and the numeric \`value\` matches what you want on the chart.
3. **Create:** \`action: "create"\` with the same \`source_type\`, \`source_config\`, and \`metric\` (namespace.metric.unit, max 200 chars). **Runs once immediately by default**; pass \`run_now: false\` to skip the first poll.

Use \`{{secret}}\` in header values; pass \`secret\` once at create/test — it is encrypted server-side and never echoed back.

## Extract types (\`source_type: "http"\`)
- **JSONata:** \`extract: { type: "jsonata", expression: "..." }\` on JSON bodies.
- **Regex:** \`extract: { type: "regex", pattern: "...", group?: 1 }\` on text/HTML.

## Preset pollers (one-line \`source_config\`)
| source_type | source_config |
|-------------|----------------|
| \`github_repo\` | \`{ repo: "owner/name", field: "stars" \\| "forks" \\| "open_issues" \\| "watchers" }\` |
| \`npm_downloads\` | \`{ package: "pkg-name" }\` |
| \`pypi_downloads\` | \`{ package: "pkg-name", field?: "last_day" \\| "last_week" \\| "last_month" }\` |

## Actions
| action | Purpose |
|--------|---------|
| \`test\` | Dry-run poller; returns extracted \`value\` |
| \`create\` | Register daily poll → metric (\`cadence\` defaults to daily) |
| \`list\` | Your schedules + plan limits (\`used\` / \`max\`) |
| \`run\` | Trigger one poll now |
| \`pause\` / \`resume\` | Disable or re-enable without deleting |
| \`delete\` | Remove schedule |

## Plan limits
- **Free:** 1 daily schedule
- **Pro ($9/mo):** 100 daily schedules

After data lands, use \`query\`, \`insight\`, and \`chart\` on the same \`metric\` as any tracked series.
`;

export const SCHEDULE_TOOL_DESCRIPTION =
  "Auto-update a hosted metric and charts daily, no cron or Python. http (REST/GraphQL/webpage, JSONata/regex, {{secret}} headers) or github_repo/npm_downloads/pypi_downloads. Test, then create. Hosted only; guide topic schedule.";

export const SCHEDULE_ACTION_DESCRIBE =
  "test|create|list|run|pause|resume|delete.";

export const SCHEDULE_SOURCE_TYPE_DESCRIBE =
  "http|github_repo|npm_downloads|pypi_downloads.";

export const SCHEDULE_SOURCE_CONFIG_DESCRIBE =
  "Per source_type; see guide topic schedule.";

export const SCHEDULE_SECRET_DESCRIBE = "{{secret}} in http headers; never echoed.";