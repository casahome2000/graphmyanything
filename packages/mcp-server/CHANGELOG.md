# Changelog

## 0.2.21 — 2026-12-21

### Changed
- **Setup / docs:** align README, npm, GitHub, and quick start on a single five-day local SVG example (`setup --no-sync` first; recall saved data before optional hosted sharing).
- **`setup --yes`:** no longer authorizes upload — run `sync` explicitly to link an account and upload pending points; `setup --no-sync` does not disconnect an existing account.
- **MCP client merge:** preserve unrelated keys in existing configs, back up only on changes, and skip malformed or conflicting JSON; fix VS Code profile `servers` + `type: "stdio"` and migrate misplaced GraphMyAnything entries.

### Fixed
- **Bare terminal invoke:** running `graphmyanything-mcp` without a subcommand only checks the runtime; guided local install is `npx -y graphmyanything-mcp@latest setup --no-sync`.

## 0.2.20 — 2026-12-18

### Added
- **`schedule` MCP tool:** managed **daily** auto-update pollers for hosted accounts — `test` then `create` for custom **http** sources (JSONata/regex extract, `{{secret}}` headers) or **github_repo** / **npm_downloads** / **pypi_downloads** presets; `list`, `run`, `pause`, `resume`, `delete`. Free plan: 1 schedule; Pro: 100. See `guide` topic `schedule`.

### Changed
- **Tool discoverability:** richer `schedule` description and parameter docs in `tools/list`; server instructions reference `guide (usage|chart|schedule)`.

### Fixed
- **Chart rendering:** proportional SVG **label**, **legend**, and **layout** scaling at custom widths/heights (#84).

## 0.2.19 — 2026-12-11

### Added
- **`track` input bounds:** at most **10,000 points per call** (`points[]`, `points_csv` rows, or `points_json` objects), with a 2,000,000-character ceiling on `points_csv` / `points_json` text and a 256-character limit on metric names. Larger backfills should be split across multiple `track` calls; errors say so.

### Changed
- **CI:** workflows now require a patched Node.js (22.24.0 / 24.24.0 / 26.15.0 or newer) before building or publishing.
- **Dependencies:** `cross-spawn` refreshed to 7.1.2 in the MCP server lockfile.
- **Tests:** terminal-routing test is portable across macOS and Linux; the facts-alignment test skips cleanly when the optional benchmark dependencies are not installed.

## 0.2.18 — 2026-12-07

### Fixed
- **`chart` in local mode:** omitting `share` now writes the local SVG (`path`) instead of requiring `share: false`. Share URLs are still requested by default only after sync (hosted mode); `share: true` without sync still prompts sign-in.
- **`track` timestamps:** millisecond epoch values (≥ 1e12) in `points[]`, `points_csv`, and `points_json` normalize to Unix seconds before storage, matching hosted ingest and fixing queries that previously returned empty series.

## 0.2.17 — 2026-12-01

### Added
- **MCP tool annotations:** every registered tool now advertises `readOnlyHint`, `destructiveHint`, `idempotentHint`, and `openWorldHint` so clients can route calls safely (read vs write vs destructive).

### Changed
- **Tool descriptions:** shorter primary descriptions with explicit sibling-tool guidance (`track` / `query` / `insight` / `chart` / `guide` / `forget`) so agents pick the right surface on the first call.
- **Input schemas:** parameter `description` fields are filled in across all six tools (bulk track inputs, query ranges, chart layout and series options, guide topics, forget scopes).
- **Workspace metadata:** root `package.json` declares MIT `license` alongside the published MCP package.

## 0.2.16 — 2026-12-01

### Added
- **Chart types:** `chart` `type` supports **20** SVG kinds (trend, comparison, distribution, and KPI families) through the shared render engine — same vocabulary locally and on hosted `/api/v1/chart`.
- **Sizing & color:** optional `width` / `height` (clamped layout) and `color` / `colors` hex overrides for single- and multi-series output.
- **Hover tooltips:** marker `<title>` text uses human-readable timestamps and values (including cumulative running totals where applicable).

### Changed
- **Chart guide & registry:** MCP `chart` schema exposes the full type enum plus width/height/color fields; hosted client forwards them on chart requests; chart-guide documents hosted share URL morphing (`/c/<id>/…` with optional type and size segments).
- **Tests:** chart schema and hosted chart query coverage for new options; SVG suite exercises all 20 types.

## 0.2.15 — 2026-11-29

### Added
- **Season overlay:** `chart` `align: "season"` or `x: "day_of_year"` overlays multiple years on a shared month/day axis (local SVG and hosted query params).
- **Chart labels:** optional `title`, `y_label`, per-series `label` / `metric_labels` with XML escape and length caps.
- **Docs guard:** tests keep README tool tables, facts tool list, and registry copy aligned with registered MCP tools (six tools including `guide`).

### Changed
- **Wordmark:** Pro/founding hosted plan gates set `wordmark: false` on local backup SVGs (optional `wordmark` render flag, default true).
- **MCP resources:** `resources/read` accepts bare guide names and common URI aliases; unknown URIs return helpful errors (no `Invalid URL`).
- **Resilience:** unhandled rejections log to stderr; tool errors return JSON instead of exiting; chart writes use `0644`/`0755` with temp-dir fallback.
- **Registry copy:** descriptions no longer enumerate tool names; token benchmark **712**-token catalog (6 tools).

## 0.2.14 — 2026-11-29

### Added
- **`guide` tool:** optional `usage` \| `chart` topic returns full markdown guides (MCP resources unchanged).
- **`track` bulk input:** `points_csv` (header `ts,value[,tag columns]`) and `points_json` (JSON array string); exactly one of `points[]` / csv / json with clear validation.

### Changed
- **Initialize instructions:** compact inline guide (~150 token cap); no `resources/read` pointer; anti-hand-driving guardrail stated once (removed from per-tool descriptions).
- **`chart`:** plan notes on tool description; hosted `plan_gate` / `outside_read_window` / compare and history notes passed through; local `path` SVG matches hosted gating (read window, first series on Free).
- **Token benchmarks:** catalog **660** (`o200k`) and on-wire `tools/list` **1174** (6 tools).

## 0.2.13 — 2026-11-28

### Changed
- **`setup` / `install`:** MCP client configs use `graphmyanything-mcp@latest` instead of pinning the running package version; sync/chart/doctor CLI hints use `@latest` as well.
- **Doctor:** warns when an existing MCP client config pins a semver older than npm `latest`.

### Added
- **Release bookkeeping:** GitHub Actions workflow on `master` `package.json` version bumps (or manual dispatch) idempotently creates `vX.Y.Z` tag, GitHub release, and MCP Registry `server.json` publish via `mcp-publisher` and GitHub OIDC (no npm).

## 0.2.12 — 2026-11-28

### Added
- Multi-metric **insight** and **chart** (2–5 series): aligned time buckets, `per_series` / `comparison` / `correlation` / `divergences`, multi-series SVG with legend and accessible default palette. Single `metric` remains backward compatible.
- Hosted API client sends `metrics` or `series` query params for multi requests.

## 0.2.11 — 2026-11-28

- **Docs / copy:** hosted pricing is **Free** plus **Pro** at **$9/mo**; removed Founding **$49** offer, preorder, and waitlist language from README, package README, agent guide, hosted API, and integrations docs (`facts/facts.json` plan keys unchanged).

## 0.2.10 — 2026-11-27

- **Hosted mode:** re-resolve credentials on each tool call; after `sync` while the server is running, the next `track`/`chart` uses hosted with no `mcp.json` edit or client restart (`GRAPHMYANYTHING_MODE=local` still forces local).
- **Local backlog:** first switch local→hosted uploads SQLite points not yet checkpointed (same resume logic as `sync`).
- **`chart` + share:** without sign-in, a short message to run version-pinned `sync` and retry — do not edit MCP config (usage guide / initialize instructions).

## 0.2.9 — 2026-11-27

- **Hosted MCP:** on API **401**, re-read credentials from keychain or file once and retry so `sync` while the server is running can take effect without restarting the client.
- **`doctor`:** invalid or revoked keys report **API key rejected (revoked or from a deleted account)** with a version-pinned `sync` next step; real network errors stay **unreachable**.
- **Docs:** README troubleshooting lists keychain service `graphmyanything-mcp`, account `graphmyanything`, `logout`, and manual reset commands.

## 0.2.8 — 2026-11-26

- **`range`:** query, insight, and chart document `7d|14d|30d|90d|1y|all` in tool schemas and MCP guides (parser already accepted them).
- **`forget`:** whole-metric delete error explains `all:true` requires `confirm:true`.
- **MCP resources:** initialize instructions name `graphmyanything://docs/usage-guide` and `chart-guide` for `resources/read`.

## 0.2.7 — 2026-11-25

- **Starter prompt:** canonical first-prompt text for `setup` output, quickstart, and `facts.json` (`copy.starterPrompt`).
- **`doctor`:** one line for API key storage (OS keychain, credentials file path, or not signed in) — never the secret.

## 0.2.6 — 2026-11-25

- **TTY bare run:** `graphmyanything-mcp` on a terminal prints install/version/Node check and quickstart link on **stderr**, then **exits 0** (no hung stdio wait). MCP clients still use piped stdio; **`--stdio`** forces server mode on a TTY for manual testing.
- **`setup` / `install`:** detects MCP clients, merges pinned absolute-path server config (backup first), optional sign-in, starter prompt.
- **OS keychain** for API keys on macOS/Linux (`0600` file fallback elsewhere). **Windows** stays file-only until keychain read is safe.
- **Sync** prints `Connected as email` when the device-token response includes `account_email`.
- **Agent guardrail** on tools, usage-guide, `llms.txt`, and package README (never read credentials files).
- Docs: **`sync`** is sign-in only; **`setup`** is the main install path.

## 0.2.5 — 2026-11-25

- **TTY stdio hint:** when the MCP server starts on a TTY, one stderr line points at [docs](https://graphmyanything.com/docs) (stdout stays clean for MCP framing).
- **CLI:** `--version` / `-v`, **`doctor`** and **`--self-test`** (Node 22.13+, masked credentials check, hosted API reachability).
- **Credentials:** default file `~/.graphmyanything/credentials.json` (0600, `_warning` field); still reads legacy `config.json`.
- **Secrets:** API keys are redacted in CLI errors (last 4 only in doctor output).
- **Docs:** troubleshooting for `spawn npx ENOENT`.

## 0.2.4 — 2026-11-24

- Docs-only: npm README sample chart and built-in **usage-guide** use the GitHub stars example (`github.stars.modelcontextprotocol.servers`) instead of `health.weight.lb`.

## 0.2.3 — 2026-11-23

- **server.json** / **package.json** descriptions shortened for MCP registry (≤100 chars).
- **`chart` `include_embed`** (default `false`): hosted responses return share `url` only; embed fields when opted in (client-side trim).
- Doc pins, Docker **0.2.3**, and benchmark refresh for lean default chart payloads.

## 0.2.2 — 2026-11-23

- **`--help`** / **`sync --help`** no longer create an empty default SQLite file (lazy MCP server load).
- Updated MCP resources **chart-guide** and **usage-guide** for hosted share links and plan limits.

## 0.2.1 — 2026-11-23

- CLI **`--help`** and **`<command> --help`** print usage (commands, flags, env vars, examples) and exit 0.
- **`GMA_API_KEY`** env alias for **`GRAPHMYANYTHING_API_KEY`**.
- Core logic is copied into `dist/vendor/core` at build time; published package has **no** `@graphmyanything/core` dependency (fixes bun/pnpm registry resolution).

## 0.2.0 — 2026-11-23

- **Hosted mode** via `sync` (device code), `status`, `local`, `logout`, `charts` CLI commands.
- Hosted MCP tools use REST API; writes mirror to local SQLite; local DB kept.
- Chart tool: `share` param; hosted `url`, `embed_svg`, `embed_png`.
- See [docs/hosted-api.md](../../docs/hosted-api.md).

## 0.1.4 — 2026-11-23

### track

- **Upsert** on `(metric, ts)` with `UNIQUE` index; legacy DBs dedupe duplicates on open (keeps latest `id`).
- Response includes **`written`** and **`replaced`** counts.

### forget

- New **`forget`** tool: delete by `ts`, `from`+`to` (Unix seconds), or `all:true` with required `confirm:true`. Always requires `metric`. Returns `deleted`.

### docs

- Repo guides: [quickstart](../../docs/quickstart.md), [examples](../../docs/examples.md), [agent-guide](../../docs/agent-guide.md) — updated for upsert/forget.

### MCP discovery

- New MCP resource **`usage-guide`** (`graphmyanything://docs/usage-guide`) — condensed when-to-track/query/chart guidance for agents.
- **`initialize` `instructions`** (≤60 tokens) — points agents at `usage-guide` and `chart-guide`.
- Fifth tool **`forget`** added to `tools/list` (compact schema vs extending `track`).

## 0.1.3 — 2026-11-23

### chart

- Default value labels: **labels: last** — one end-value beside the last point; no labels stacked on markers by default.
- New **labels** option: `none` | `last` (default) | `extremes` | `all` with bounding-box collision avoidance vs markers and other labels.
- Extra Y-axis headroom so peaks do not crowd the title; wider right padding for end labels.
- Tooltips use span-aware dates (e.g. `1996 — 192.6k`) instead of raw ISO UTC strings.

### MCP discovery

- Richer enum descriptions on `chart`, `query`, and `insight` tools; short chart blurb in tools/list plus **chart-guide** MCP resource for the full choosing guide.

### docs

- Install docs primary: `npx -y graphmyanything-mcp@latest` with optional pin to `0.1.3`.

## 0.1.2 — 2026-11-22

### chart

- X-axis date/time ticks with span-aware formatting (years, month/day, intraday times), baseline axis line, and extra padding so labels do not clip.
- Circle markers on each point when \(n \le 60\) (thinned above that), with SVG `<title>` tooltips for exact timestamp and value.
- Value labels on first, last, min, and max; all points labeled when \(n \le 12\).

### query / tools

- Fix `tokens_estimate` on `query` (was always `0` because the field was set after `JSON.stringify`).
- Every tool response (`track`, `query`, `insight`, `chart`) now includes `tokens_estimate` (chars ÷ 4, documented as an estimate).