# GraphMyAnything — quick start

**<!-- fact:copy.headline -->Build once. Ask forever.<!-- /fact -->** Save five sample signup counts, open a local SVG and ask a follow-up question. No account or external data source required.

## Install the MCP server

With **Node.js 22.13+**, [use the guided setup](https://graphmyanything.com/docs/quickstart?utm_source=github&utm_medium=quickstart) or run this in a terminal:

```bash
npx -y graphmyanything-mcp@latest setup --no-sync
```

Choose your client if prompted. Restart it, enable **graphmyanything** and check for `track` and `chart` in the tools list. In Cursor, check Settings → MCP. In VS Code, run **MCP: List Servers** from the Command Palette. In Claude Code, run `/mcp`.

## First prompt

Paste this into your agent's chat:

> <!-- fact:copy.starterPrompt -->Use GraphMyAnything to save 12, 18, 15, 24 and 31 as daily values for demo.signups.count over the last five days, ending today. Make a line chart with share:false and give me the SVG path.<!-- /fact -->

Open the returned `.svg` path in your browser or editor. If the path isn't clickable, choose **File → Open** and paste it there. You should see **five points**: 12, 18, 15, 24 and 31, with a dip on day three. No public link is created.

In a **new chat** with the same client, ask:

> Use GraphMyAnything to read `demo.signups.count` for the last five days. What changed since day one?

Expect 12 to 31, up 19, without repeating the numbers. You can stop here and keep working locally.

## Optional: share a live chart

`sync` uploads **all pending local history**, not just the demo, to your account and keeps the local SQLite database as a backup. To opt in, run:

```bash
npx -y graphmyanything-mcp@latest sync
```

If prompted, enter the device code at [graphmyanything.com/connect](https://graphmyanything.com/connect). Once sync finishes, ask for a **public link**:

> <!-- fact:copy.hostedPrompt -->Use GraphMyAnything to chart the last seven days of demo.signups.count with share:true and return the live link.<!-- /fact -->

Open the returned `https://graphmyanything.com/c/…` link. Anyone with the link can view the chart. The seven-day window includes the five points you saved; it doesn't invent the other two days.

`--no-sync` skips sign-in without disconnecting an existing account. In hosted mode, reads use the hosted API and writes also go to local SQLite. `share:false` suppresses the public link, not sync. Set `GRAPHMYANYTHING_MODE=local` in the server environment to force local mode.

## Optional: collect new data daily

After sync, you can [track GitHub stars, npm downloads or PyPI downloads](https://graphmyanything.com/docs/quickstart?utm_source=github&utm_medium=quickstart#quickstart-schedules) without a public link. Free includes one daily schedule. Use a separate metric so the demo values don't mix with real readings.

Need a second schedule, multiple metrics on one chart or more than <!-- fact:plans.free.readDays -->90<!-- /fact --> days of hosted reads? [Compare Free and Pro](https://graphmyanything.com/#pricing).

## Reference

**Pricing:** [graphmyanything.com](https://graphmyanything.com) — **Free:** <!-- fact:plans.free.metrics -->3<!-- /fact --> metrics, <!-- fact:plans.free.points fmt:compactK -->10k<!-- /fact --> points, <!-- fact:plans.free.readDays -->90<!-- /fact -->-day reads, <!-- fact:plans.free.shareLinks -->3<!-- /fact --> share links; **Pro:** <!-- fact:plans.founding.thenMonthlyUsd fmt:usd0 -->$9<!-- /fact -->/mo (auto-renews; cancel anytime) for higher limits (<!-- fact:plans.founding.metrics -->50<!-- /fact --> metrics, <!-- fact:plans.founding.points fmt:compact -->1M<!-- /fact --> points, full-history reads, <!-- fact:plans.founding.shareLinks -->100<!-- /fact --> share links).

### CLI commands

Run `npx -y graphmyanything-mcp@latest` followed by the command:

| Command | Purpose |
|---------|---------|
| `status` | Mode, paths, plan usage when hosted |
| `local` | Prefer local mode (keeps saved API key) |
| `logout` | Sign out without deleting local metrics |
| `charts` | List recent local SVG chart files |
| `setup` / `install` | Configure the client; `--no-sync` skips sign-in |
| `sync` | Link your account and upload pending history; does not install or enable MCP |
| `doctor` | Node version, credentials (masked), API reachability |
| `--version` / `-v` | Print installed package version |

**Hosted deletes:** `forget` is a permanent delete. In hosted mode it removes data on the server **and** from your local SQLite mirror for the same `metric` / time filter.

## Client configuration

`setup` uses `graphmyanything-mcp@latest` and backs up existing JSON files before editing them. To select a client explicitly, pass `cursor`, `claude-desktop`, `claude-code`, `vscode` or `windsurf` after `setup`. Claude Code uses its own CLI.

For manual setup, merge the appropriate entry below into your client config. The client launches the server over stdio, so don't include `setup` or `--no-sync` in its arguments. For a reproducible pin, replace `latest` in the package argument with a version such as **<!-- fact:package.version -->0.2.21<!-- /fact -->**.

### Cursor, Claude Desktop, Windsurf and portable `.mcp.json`

These use `mcpServers`:

- Cursor: `~/.cursor/mcp.json` (user) or `.cursor/mcp.json` (project).
- Claude Desktop: `~/Library/Application Support/Claude/claude_desktop_config.json` (macOS) or `%APPDATA%\Claude\claude_desktop_config.json` (Windows).
- Windsurf: `~/.codeium/windsurf/mcp_config.json` or `~/.windsurf/mcp.json`.
- Portable [`.mcp.json`](../.mcp.json): for clients that support this project file, not the VS Code user profile.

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

Open **MCP: Open User Configuration** from the Command Palette. VS Code's user profile `mcp.json` uses `servers` with `"type": "stdio"`. This is also the format for workspace `.vscode/mcp.json`.

The default user file is `~/Library/Application Support/Code/User/mcp.json` on macOS, `%APPDATA%\Code\User\mcp.json` on Windows or `~/.config/Code/User/mcp.json` on Linux.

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

### Docker

Persistent data under `/data`:

```bash
docker build -t graphmyanything-mcp https://github.com/casahome2000/graphmyanything.git
docker run -i --rm -v gma-data:/data graphmyanything-mcp
```

The image sets `GRAPHMYANYTHING_DB_PATH=/data/metrics.db`. It installs `graphmyanything-mcp` **<!-- fact:package.version -->0.2.21<!-- /fact -->** by default (`GMA_MCP_VERSION` build-arg). Point your MCP host at `docker run -i … graphmyanything-mcp` as the stdio command.

## Where data lives

| What | Default path |
|------|----------------|
| SQLite metrics DB | `~/.graphmyanything/metrics.db` |
| Chart SVGs | `~/.graphmyanything/charts/` |

| Env var | Purpose |
|---------|---------|
| `GRAPHMYANYTHING_DB_PATH` | Custom DB file |
| `GRAPHMYANYTHING_CHARTS_DIR` | Custom chart directory (by default `charts/` beside the DB) |
| `GRAPHMYANYTHING_CONFIG_PATH` | Custom credentials file (default `~/.graphmyanything/credentials.json`, mode `0600`) |
| `GRAPHMYANYTHING_API_KEY` / `GMA_API_KEY` | Hosted API key override |

In Docker, defaults are under `/data` (see image `ENV`).

## MCP resources for agents

Without bloating `tools/list`, the server exposes:

- **`chart-guide`** — `graphmyanything://docs/chart-guide` — chart type, theme, labels, range.
- **`usage-guide`** — `graphmyanything://docs/usage-guide` — when to track, forget, query, insight, or chart.

The server's **initialize** response includes a short instruction to read those resources.

## Update to a newer package

1. Keep `@latest` or bump the pinned version in your MCP config (for Docker, rebuild with `GMA_MCP_VERSION`).
2. **Restart** the MCP server in the client to launch the new version.

There is no in-process upgrade; each client spawn runs `npx` again.

## Troubleshooting

### MCP host shows `spawn npx ENOENT`

The IDE could not find `npx` on its `PATH` (common right after installing Node, before a client restart).

1. Install **Node.js 22.13+** and confirm `npx -y graphmyanything-mcp@latest --version` works in a terminal.
2. **Restart** the MCP client (Cursor, Claude Desktop, VS Code, etc.) so it picks up your shell `PATH`.
3. If it still fails, point `command` at the absolute `npx` path from `which npx` (keep the same `args`, e.g. `["-y", "graphmyanything-mcp@latest"]`).

### The bare command exits in a terminal

Without a subcommand, the CLI prints a short install check and exits in an interactive terminal. Use `setup --no-sync` to configure your client. The client launches the server with piped stdio when you chat.

### Hosted sign-in

Saved keys use macOS Keychain or Linux `secret-tool` when available, otherwise the credentials file (including on Windows). Legacy `~/.graphmyanything/config.json` is still read. Run `npx -y graphmyanything-mcp@latest doctor` to verify Node, credentials (masked) and API reachability. After `sync`, retry the tool: it picks up new credentials on the next call.

## Next steps

- [Examples](./examples.md) — copy-paste prompts and tool JSON.
- [Agent guide](./agent-guide.md) — when to keep, store, update, and use metrics.
- [Root README](../README.md) — benchmarks and repo map.
- [n8n Stripe MRR template](../integrations/n8n/README.md) — daily `track → query → insight → chart`.