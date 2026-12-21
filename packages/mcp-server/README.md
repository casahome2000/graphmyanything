# graphmyanything-mcp

**<!-- fact:copy.headline -->Build once. Ask forever.<!-- /fact -->** Give your AI agent a local SQLite history for metrics, SVG charts and follow-up questions. No account needed for your first chart.

## Install and make your first chart

With **Node.js 22.13+**, [use the guided setup](https://graphmyanything.com/docs/quickstart?utm_source=npm&utm_medium=readme) for Cursor, VS Code or Claude Code, or run this in a terminal:

```bash
npx -y graphmyanything-mcp@latest setup --no-sync
```

Choose your client if prompted. Restart it, enable **graphmyanything** and check for `track` and `chart` in the tools list. Paste this into chat:

> <!-- fact:copy.starterPrompt -->Use GraphMyAnything to save 12, 18, 15, 24 and 31 as daily values for demo.signups.count over the last five days, ending today. Make a line chart with share:false and give me the SVG path.<!-- /fact -->

Open the returned `.svg` path in your browser or editor. You should see **five points**, dipping on day three and ending at 31.

In a **new chat** with the same client, ask: “Use GraphMyAnything to read `demo.signups.count` for the last five days. What changed since day one?” Expect 12 to 31, up 19, without repeating the numbers.

## Optional: share a live chart

`sync` uploads **all pending local history**, not just the demo, to your account and keeps the local database as a backup. To opt in, run:

```bash
npx -y graphmyanything-mcp@latest sync
```

Follow the sign-in instructions if prompted. Once sync finishes, ask for a **public link**:

> <!-- fact:copy.hostedPrompt -->Use GraphMyAnything to chart the last seven days of demo.signups.count with share:true and return the live link.<!-- /fact -->

Anyone with the link can view the chart. After sync, you can also [track npm downloads daily](https://graphmyanything.com/docs/quickstart?utm_source=npm&utm_medium=readme&sample=npm#quickstart-schedules) without making a public link.

## Chart examples

| Population (30y, dark) | GitHub stars (4 points, light) |
|---|---|
| ![30-year population chart](./docs/sample-population-30y-dark.png) | ![GitHub stars chart](./docs/sample-github-stars-4pt-light.png) |

Charts include **x-axis date/time ticks**, **hover tooltips** on markers (open the SVG in a browser), and by default a single **end-value label** (`labels: last`). Every tool response includes `tokens_estimate` (payload size ÷ 4, approximate).

## Reference

**Pricing:** [graphmyanything.com](https://graphmyanything.com) — **Free:** <!-- fact:plans.free.metrics -->3<!-- /fact --> metrics, <!-- fact:plans.free.points fmt:compactK -->10k<!-- /fact --> points, <!-- fact:plans.free.readDays -->90<!-- /fact -->-day reads, <!-- fact:plans.free.shareLinks -->3<!-- /fact --> share links; **Pro:** <!-- fact:plans.founding.thenMonthlyUsd fmt:usd0 -->$9<!-- /fact -->/mo (auto-renews; cancel anytime) for higher limits (<!-- fact:plans.founding.metrics -->50<!-- /fact --> metrics, <!-- fact:plans.founding.points fmt:compact -->1M<!-- /fact --> points, full-history reads, <!-- fact:plans.founding.shareLinks -->100<!-- /fact --> share links).

| Doc | Contents |
|-----|----------|
| [Quick start](https://github.com/casahome2000/graphmyanything/blob/master/docs/quickstart.md) | MCP install (Cursor, Claude, VS Code, Windsurf, Docker) |
| [Examples](https://github.com/casahome2000/graphmyanything/blob/master/docs/examples.md) | Prompts + validated tool JSON |
| [Agent guide](https://github.com/casahome2000/graphmyanything/blob/master/docs/agent-guide.md) | When to track, query, insight, or chart |
| [Hosted API](https://github.com/casahome2000/graphmyanything/blob/master/docs/hosted-api.md) | Device sync, plan limits, share URLs |

Agents: MCP resources **`usage-guide`** and **`chart-guide`**; initialize includes a short pointer to read them.

### Local storage

Metrics persist at `~/.graphmyanything/metrics.db` (override with `GRAPHMYANYTHING_DB_PATH`). Charts are written beside the DB (`<db-dir>/charts/`) when the DB path is custom, or override with `GRAPHMYANYTHING_CHARTS_DIR`; default `~/.graphmyanything/charts/`. To list recent SVG paths, run `npx -y graphmyanything-mcp@latest charts`.

**No telemetry** — we do not phone home; install counts come from npm downloads only.

## Tools

| Tool | What it does |
|------|----------------|
| `track` | Upsert by `(metric, ts)` — `value` or `points[]`, optional `tags`; returns `written` + `replaced` |
| `forget` | Delete by `ts`, `from`+`to`, or `all:true`+`confirm:true` (always requires `metric`) |
| `query` | Summary + LTTB series within `token_budget` (`metric`, `range` like `90d`, `token_budget`); includes `tokens_estimate` |
| `insight` | Plain-English trend, MAD anomalies, naive forecast |
| `chart` | Writes a dark/light **640×320 SVG** on disk (`path`): x-axis ticks, point markers (≤60 or thinned), `labels` `none`/`last` (default)/`extremes`/`all`. **Local:** `url` is `null`. **Hosted** (after `sync`): share `url` by default; `include_embed: true` adds `embed_svg` / `embed_png`; `share: false` omits the public URL. |
| `schedule` | **Hosted:** managed **daily** pollers → metrics (`test`/`create` for HTTP + JSONata/regex or GitHub/npm/PyPI presets; `list`/`run`/`pause`/`resume`/`delete`). Free: 1 schedule; Pro: 100. |
| `guide` | Returns usage, chart, and/or schedule markdown (`topic`: `usage` \| `chart` \| `schedule`; omit for all). |

## Hosted sync and troubleshooting

`setup --no-sync` skips sign-in without disconnecting an existing account. `sync` does not install or enable MCP. In hosted mode `share: false` suppresses the public link, not sync. Set `GRAPHMYANYTHING_MODE=local` in the MCP server environment to force local mode.

Run `npx -y graphmyanything-mcp@latest status` to check mode and plan usage. Use `npx -y graphmyanything-mcp@latest logout` to sign out without deleting local metrics.

API keys use the OS keychain when available (macOS Keychain or Linux `secret-tool`). The fallback, including on Windows, is `~/.graphmyanything/credentials.json` (mode `0600`, override with `GRAPHMYANYTHING_CONFIG_PATH`). Legacy `config.json` is still read. `GRAPHMYANYTHING_API_KEY` or `GMA_API_KEY` overrides the saved key.

**Sign-in issues:** `npx -y graphmyanything-mcp@latest doctor` checks Node, credentials (masked) and API reachability. If the saved key is rejected, run `npx -y graphmyanything-mcp@latest sync` again and retry the tool. The server picks up refreshed credentials on the next call.

Without a subcommand, the CLI prints a short install check and exits in an interactive terminal. Use `setup --no-sync` to configure your client. The client launches the server with piped stdio when you chat.

**Agents:** If graphmyanything tools are not in your tool list, stop and ask the user to enable graphmyanything in their client's MCP settings. Never read `~/.graphmyanything` or any credentials file, never call the hosted API directly, and never drive the stdio server by hand.

**Troubleshooting `spawn npx ENOENT`:** your MCP host cannot find `npx` on `PATH`. Install Node.js 22.13+, restart the client, or set `command` to the absolute path from `which npx` (same `args` as today).

## Manual client config

`setup` configures `graphmyanything-mcp@latest`. To pin a release, replace `latest` in the client config with a version such as **<!-- fact:package.version -->0.2.21<!-- /fact -->**. The client runs the server over stdio; leave `setup` and `--no-sync` out of the server arguments.

### Cursor, Claude Desktop and portable `.mcp.json`

Merge this into Cursor's `~/.cursor/mcp.json`, Claude Desktop's `claude_desktop_config.json`, or a portable `.mcp.json`:

```json
{
  "mcpServers": {
    "graphmyanything": {
      "command": "npx",
      "args": ["-y", "graphmyanything-mcp@latest"]
    }
  }
}
```

### VS Code

VS Code's user profile `mcp.json` uses `servers`, not `mcpServers`:

```json
{
  "servers": {
    "graphmyanything": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "graphmyanything-mcp@latest"]
    }
  }
}
```

### Claude Code

```bash
claude mcp add graphmyanything -- npx -y graphmyanything-mcp@latest
```

## Example session

```
track(metric="stripe.mrr", value=84210, tags={"plan":"pro"})
query(metric="stripe.mrr", range="90d", token_budget=200)
insight(metric="stripe.mrr", range="90d")
insight(metrics=["stripe.mrr","stripe.subscribers"], range="90d")
chart(metric="stripe.mrr", range="90d", type="area", theme="dark", labels="last")
→ {"path":"/Users/you/.graphmyanything/charts/stripe.mrr-….svg","url":null,"hosted_url_note":"Local chart only. Run `npx -y graphmyanything-mcp@latest sync` to get live chart links.","tokens_estimate":42}
```

## Develop

```bash
npm install
npm run build
npm test
npm run docs:chart-samples   # writes PNG/SVG samples under docs/
```

## License

MIT