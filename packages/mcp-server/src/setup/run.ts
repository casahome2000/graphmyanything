import { createInterface } from "node:readline";
import { spawnSync } from "node:child_process";
import { linkDeviceAndSync } from "../cli/sync-auth.js";
import { redactSecretsInText } from "../lib/mask-secret.js";
import {
  MCP_CLIENT_LABEL,
  STARTER_PROMPT,
  clientConfigTarget,
  detectInstalledClients,
  parseClientArg,
  type McpClientId,
} from "./clients.js";
import { buildMcpServerEntry } from "./spawn-paths.js";
import { mergeGraphmyanythingServer } from "./merge-config.js";

function confirmSync(): Promise<boolean> {
  if (!process.stdin.isTTY) return Promise.resolve(false);
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stderr });
    rl.once("close", () => resolve(false));
    rl.question(
      "Link your GraphMyAnything account and upload pending local points now? [y/N] ",
      (ans) => {
        resolve(/^(y|yes)$/i.test(ans.trim()));
        rl.close();
      },
    );
  });
}

function pickClientInteractive(candidates: McpClientId[]): Promise<McpClientId> {
  return new Promise((resolve, reject) => {
    const rl = createInterface({ input: process.stdin, output: process.stderr });
    console.error("Multiple MCP clients detected:");
    candidates.forEach((c, i) => {
      console.error(`  ${i + 1}) ${MCP_CLIENT_LABEL[c]}`);
    });
    rl.question("Choose a client (number): ", (ans) => {
      rl.close();
      const n = Number.parseInt(ans.trim(), 10);
      if (n >= 1 && n <= candidates.length) resolve(candidates[n - 1]!);
      else reject(new Error("Invalid choice"));
    });
  });
}

function applyClaudeCode(entry: { command: string; args: string[] }): boolean {
  const args = [entry.command, ...entry.args];
  const r = spawnSync(
    "claude",
    ["mcp", "add", "graphmyanything", "--", ...args],
    { encoding: "utf8", stdio: "inherit" },
  );
  return r.status === 0;
}

export type SetupOptions = {
  clientArg?: string;
  yes?: boolean;
  skipSync?: boolean;
};

export async function runSetup(opts: SetupOptions = {}): Promise<number> {
  const entry = buildMcpServerEntry();
  console.error(
    `MCP command: ${entry.command} ${entry.args.join(" ")}`,
  );

  let client = parseClientArg(opts.clientArg);
  if (!client) {
    if (opts.clientArg) {
      console.error(`Unknown client: ${opts.clientArg}. Run \`graphmyanything-mcp setup --help\`.`);
      return 1;
    }
    const detected = detectInstalledClients();
    if (detected.length === 0) {
      console.error(
        "No supported MCP client detected. Install Cursor, Claude Desktop, Claude Code, VS Code, or Windsurf, then run setup again.",
      );
      return 1;
    }
    if (detected.length === 1 || opts.yes) client = detected[0]!;
    else if (process.stdin.isTTY) client = await pickClientInteractive(detected);
    else {
      console.error(`Multiple clients detected. Run setup with a client name: ${detected.join(", ")}.`);
      return 1;
    }
  }

  const target = clientConfigTarget(client);
  if (!target) {
    console.error(`Unknown client: ${client}`);
    return 1;
  }

  if (target.kind === "claude-cli") {
    if (!applyClaudeCode(entry)) {
      console.error("claude mcp add failed. Is Claude Code installed?");
      return 1;
    }
    console.error(`Updated Claude Code MCP registry for graphmyanything.`);
  } else {
    try {
      mergeGraphmyanythingServer(target.path, entry, client);
    } catch (err) {
      console.error(err instanceof Error ? err.message : String(err));
      return 1;
    }
    console.error(`Configured graphmyanything in ${target.path}.`);
  }

  if (!opts.skipSync && !opts.yes && await confirmSync()) {
    let synced = false;
    try {
      synced = (await linkDeviceAndSync()) === 0;
    } catch (err) {
      console.error(redactSecretsInText(err instanceof Error ? err.message : String(err)));
    }
    if (!synced) console.error("Sync incomplete — run `graphmyanything-mcp sync` later.");
  } else {
    console.error(
      "Sync skipped. Use `graphmyanything-mcp setup --no-sync` for local setup, " +
        "or `graphmyanything-mcp sync` later to upload pending local points.",
    );
  }

  const label = MCP_CLIENT_LABEL[client];
  const settingsHint =
    client === "cursor" || client === "vscode" || client === "windsurf"
      ? `${label} (or toggle graphmyanything on in Settings > MCP)`
      : client === "claude-desktop"
        ? `${label} (restart after config change)`
        : `${label}`;
  console.error(
    `Restart ${settingsHint}, then paste this prompt:`,
  );
  console.error(STARTER_PROMPT);

  return 0;
}