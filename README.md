# GraphMyAnything

**<!-- fact:copy.headline -->Build once. Ask forever.<!-- /fact -->**

[`graphmyanything-mcp`](https://www.npmjs.com/package/graphmyanything-mcp) lets your AI agent save metrics in SQLite, draw SVG charts and answer follow-up questions from the same data. Your first chart needs no account.

## Quick start

With **Node.js 22.13+**, [use the guided setup](https://graphmyanything.com/docs/quickstart?utm_source=github&utm_medium=readme) for Cursor, VS Code or Claude Code, or run this in a terminal:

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

Anyone with the link can view the chart. Prefer to keep it private? After sync, you can [track a real metric daily](https://graphmyanything.com/docs/quickstart?utm_source=github&utm_medium=readme#quickstart-schedules) without making a public link.

## Reference

**Registry name:** `io.github.casahome2000/graphmyanything-mcp` · **License:** MIT

**Pricing:** [graphmyanything.com](https://graphmyanything.com) — **Free:** <!-- fact:plans.free.metrics -->3<!-- /fact --> metrics, <!-- fact:plans.free.points fmt:compactK -->10k<!-- /fact --> points, <!-- fact:plans.free.readDays -->90<!-- /fact -->-day reads, <!-- fact:plans.free.shareLinks -->3<!-- /fact --> share links; **Pro:** <!-- fact:plans.founding.thenMonthlyUsd fmt:usd0 -->$9<!-- /fact -->/mo (auto-renews; cancel anytime) for higher limits (<!-- fact:plans.founding.metrics -->50<!-- /fact --> metrics, <!-- fact:plans.founding.points fmt:compact -->1M<!-- /fact --> points, full-history reads, <!-- fact:plans.founding.shareLinks -->100<!-- /fact --> share links).

| Doc | Audience |
|-----|----------|
| [Quick start](./docs/quickstart.md) | Install in Cursor, Claude, VS Code, Windsurf, Docker |
| [Examples](./docs/examples.md) | Copy-paste prompts, tool JSON, sample responses |
| [Agent guide](./docs/agent-guide.md) | When to keep, store, update, and use metrics |

MCP resources for agents: **`usage-guide`**, **`chart-guide`** (not duplicated in `tools/list`).

## What it does

1. **Track** values (single points, batches, or historical series).
2. **Query** compact numeric summaries and optional downsampled points within a token budget.
3. **Insight** plain-English trend, anomalies, and a simple forecast.
4. **Forget** hard-delete points, ranges, or a whole metric (`confirm` when `all: true`).
5. **Chart** dark/light **640×320 SVG** locally; in **hosted** mode returns share `url` (`https://graphmyanything.com/c/<id>`). `include_embed: true` adds embed URLs; `share: false` omits the public URL. Tool payloads include `tokens_estimate` (chars ÷ 4, approximate).

`--no-sync` skips sign-in; it does not disconnect an existing account. In hosted mode `share: false` suppresses the public link, not sync. See the [hosted API contract](./docs/hosted-api.md).

### Local paths & env vars

| Location | Default |
|----------|---------|
| SQLite DB | `~/.graphmyanything/metrics.db` |
| Chart SVGs | `~/.graphmyanything/charts/` |

| Variable | Purpose |
|----------|---------|
| `GRAPHMYANYTHING_DB_PATH` | Custom SQLite file path |
| `GRAPHMYANYTHING_CHARTS_DIR` | Custom chart output directory (otherwise `charts/` next to the DB when the DB path is custom) |
| `GRAPHMYANYTHING_MODE` | Set to `local` to force local mode |
| `GRAPHMYANYTHING_API_KEY` / `GMA_API_KEY` | Hosted mode API key (overrides config file) |
| `GRAPHMYANYTHING_CONFIG_PATH` | Custom credentials file (default `~/.graphmyanything/credentials.json`, mode `0600`; legacy `config.json` is still read) |
| `GRAPHMYANYTHING_API_BASE` | Override hosted API base (testing) |

**No telemetry** in the MCP server — we do not phone home from your agent sessions.

## Tools (<!-- fact:tools.count fmt:word -->seven<!-- /fact -->)

| Tool | One-liner | Tiny example |
|------|-----------|--------------|
| **track** | Upsert point(s) by (metric, ts); returns `written` + `replaced` | `track(metric="stripe.mrr", value=84210, tags={"plan":"pro"})` |
| **forget** | Delete point, range, or whole metric (`confirm` when `all:true`) | `forget(metric="stripe.mrr", ts=1732147200)` |
| **query** | Compact summary (latest, min, max, mean, trend, % change), optional downsampled points within a token budget | `query(metric="stripe.mrr", range="90d", token_budget=200, points="auto")` |
| **insight** | Plain-English trend, anomalies, and a simple forecast | `insight(metric="stripe.mrr", range="90d")` |
| **chart** | Labeled **640×320 SVG**; **local:** `path`; **hosted:** share `url` by default; `include_embed: true` for embed URLs; `share: false` omits the public URL | `chart(...)` → `url` and/or local `path` |
| **schedule** | Hosted daily auto-updates: test/create HTTP or preset pollers; list, run, pause, resume, delete (Free **1** / Pro **100** daily schedules) | `schedule(action="test", source_type="http", …)` then `create` |
| **guide** | Full usage, chart, or schedule markdown (`topic`: `usage` \| `chart` \| `schedule`; omit for all) | `guide(topic="schedule")` |

Schema details match [`packages/mcp-server/src/tool-catalog.ts`](packages/mcp-server/src/tool-catalog.ts).

Pure chart/summary/insight logic (no I/O) lives in [`packages/core`](packages/core/) for pinning or copying into other apps.

## Client config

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

## n8n

Scheduled **track → query → insight → chart** template: [`integrations/n8n/`](integrations/n8n/) (import `track-stripe-mrr-daily.json`, MCP Client stdio, `graphmyanything-mcp@latest`).

## Why tokens matter (one chart question)

Reproducible benchmark: [`benchmarks/token-benchmark/`](benchmarks/token-benchmark/) — from the repo root, run `npm run benchmark:tokens` (after `npm ci` in that directory).

**End-to-end agent tokens** (single “show me the chart + trend” flow, **single question, end-to-end (cold)**):

| Approach | Tokens |
|----------|--------|
| Inline JSON + matplotlib in chat | **<!-- fact:benchmark.inlineE2ETokens fmt:int -->2,447<!-- /fact -->** |
| Python file off-context (E2E) | **<!-- fact:benchmark.fileE2ETokens fmt:int -->658<!-- /fact -->** |
| **GMA lean** (`query` + `chart`, default hosted chart) | **<!-- fact:benchmark.leanTokens fmt:int -->288<!-- /fact -->** (**<!-- fact:benchmark.leanReductionPct -->56.2<!-- /fact -->% fewer** than file E2E) |
| **GMA lean** + `include_embed: true` | **<!-- fact:benchmark.embedTokens fmt:int -->344<!-- /fact -->** (**<!-- fact:benchmark.embedReductionPct -->47.7<!-- /fact -->% fewer**) |

**30 warm sessions (per-session GMA lean <!-- fact:benchmark.leanTokens -->288<!-- /fact -->):** file E2E warm cumulative **<!-- fact:benchmark.warm30.fileTokens fmt:int -->21,390<!-- /fact -->** vs **GMA lean** **<!-- fact:benchmark.warm30.gmaTokens fmt:int -->8,640<!-- /fact -->** (**<!-- fact:benchmark.warm30.reductionPct -->59.6<!-- /fact -->% fewer**).

**Cost per 1,000 identical questions** (<!-- fact:benchmark.costModel.label -->GPT-5.2<!-- /fact --> at $<!-- fact:benchmark.costModel.inputPerMillionUsd -->1.75<!-- /fact -->/M input · $<!-- fact:benchmark.costModel.outputPerMillionUsd -->14<!-- /fact -->/M output — see [`results.md`](benchmarks/token-benchmark/results.md)): file E2E cold **<!-- fact:benchmark.costPer1kQuestionsUsd.file fmt:usd -->$6.00<!-- /fact -->** vs GMA lean **<!-- fact:benchmark.costPer1kQuestionsUsd.lean fmt:usd -->$1.66<!-- /fact -->**. Dollar lines scale linearly if your model’s per-token pricing differs.

**Caveats (read before citing):**

- Modeled flows from [`e2e-flows.ts`](benchmarks/token-benchmark/e2e-flows.ts), not live agent traces — counts are reproducible via `npm run benchmark:tokens`.
- MCP **tool schema overhead** **<!-- fact:tools.listTokens -->1551<!-- /fact -->** tokens (<!-- fact:tools.count -->7<!-- /fact --> tools, `<!-- fact:benchmark.tokenizer -->o200k<!-- /fact -->`) vs **<!-- fact:benchmark.pythonHarnessListTokens -->248<!-- /fact -->** for a representative 6-tool Python harness (see benchmark tables); caching often applies schemas once after turn 1.
- **Best-case** file Python (pre-cached script, no discovery) ≈ **<!-- fact:benchmark.bestCaseScriptTokens -->167<!-- /fact -->** tokens — deliberate lower bound; citing without full E2E is misleading.

A script that already exists and needs no discovery can still be cheaper (~<!-- fact:benchmark.bestCaseScriptTokens -->167<!-- /fact --> tokens); GraphMyAnything wins on the full workflow and on repeat questions.

## Repo map

| Path | Contents |
|------|----------|
| [`packages/mcp-server/`](packages/mcp-server/) | npm package, tests, `server.json` |
| [`integrations/n8n/`](integrations/n8n/) | Workflow template |
| [`benchmarks/token-benchmark/`](benchmarks/token-benchmark/) | Token comparison + chart |

## Develop the MCP server

```bash
cd packages/mcp-server && npm install && npm run build && npm test
```

## License

MIT — see [`packages/mcp-server/LICENSE`](packages/mcp-server/LICENSE).
