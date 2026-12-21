import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { linkDeviceAndSync } from "../src/cli/sync-auth.js";
import { STARTER_PROMPT } from "../src/setup/clients.js";
import { mergeGraphmyanythingServer } from "../src/setup/merge-config.js";
import { runSetup } from "../src/setup/run.js";

const { question, spawn } = vi.hoisted(() => ({
  question: vi.fn(),
  spawn: vi.fn(() => ({ status: 0 })),
}));

vi.mock("node:readline", () => ({
  createInterface: () => ({ question, once: vi.fn(), close: vi.fn() }),
}));
vi.mock("node:child_process", () => ({ spawnSync: spawn }));
vi.mock("../src/cli/sync-auth.js", () => ({ linkDeviceAndSync: vi.fn() }));
vi.mock("../src/setup/merge-config.js", () => ({ mergeGraphmyanythingServer: vi.fn() }));
vi.mock("../src/setup/spawn-paths.js", () => ({
  buildMcpServerEntry: () => ({ command: "npx", args: ["graphmyanything-mcp@latest"] }),
}));
vi.mock("../src/setup/clients.js", async (load) => ({
  ...await load<typeof import("../src/setup/clients.js")>(),
  clientConfigTarget: (id: string) => id === "claude-code"
    ? { kind: "claude-cli" }
    : { kind: "json-file", path: "fixture.json" },
  detectInstalledClients: () => ["cursor", "vscode"],
}));

describe("setup consent and handoff (mocked clients and sync)", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(process, "stdin", "get").mockReturnValue({ isTTY: true } as typeof process.stdin);
    question.mockImplementation((_prompt, answer) => answer(""));
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
  });

  it("explains the upload, defaults to no and passes VS Code through to the merger", async () => {
    expect(await runSetup({ clientArg: "vscode" })).toBe(0);
    expect(question).toHaveBeenCalledWith(
      expect.stringMatching(/upload pending local points.*\[y\/N\]/),
      expect.any(Function),
    );
    expect(mergeGraphmyanythingServer).toHaveBeenCalledWith("fixture.json", expect.anything(), "vscode");
    expect(linkDeviceAndSync).not.toHaveBeenCalled();
    expect(console.error).toHaveBeenCalledWith(expect.stringContaining("setup --no-sync"));
    expect(console.error).toHaveBeenLastCalledWith(STARTER_PROMPT);
  });

  it.each([{ yes: true }, { clientArg: "cursor", skipSync: true }, { clientArg: "claude-code", yes: true }])(
    "skips sync and prints the shared starter prompt for %j",
    async (opts) => {
      expect(await runSetup(opts)).toBe(0);
      expect(question).not.toHaveBeenCalled();
      expect(linkDeviceAndSync).not.toHaveBeenCalled();
      expect(console.error).toHaveBeenLastCalledWith(STARTER_PROMPT);
    },
  );

  it("does not authorize uploads on piped stdin", async () => {
    vi.spyOn(process, "stdin", "get").mockReturnValue({ isTTY: false } as typeof process.stdin);
    expect(await runSetup({ clientArg: "windsurf" })).toBe(0);
    expect(question).not.toHaveBeenCalled();
    expect(linkDeviceAndSync).not.toHaveBeenCalled();
    expect(console.error).toHaveBeenLastCalledWith(STARTER_PROMPT);
  });

  it.each(["success", "incomplete", "error"])("prints the prompt after explicit sync: %s", async (result) => {
    question.mockImplementationOnce((_prompt, answer) => answer(" YES "));
    if (result === "error") vi.mocked(linkDeviceAndSync).mockRejectedValueOnce(new Error("offline"));
    else vi.mocked(linkDeviceAndSync).mockResolvedValueOnce(result === "success" ? 0 : 1);
    expect(await runSetup({ clientArg: "claude-desktop" })).toBe(0);
    expect(linkDeviceAndSync).toHaveBeenCalledOnce();
    expect(console.error).toHaveBeenLastCalledWith(STARTER_PROMPT);
  });

  it("reports a config error without syncing or claiming setup succeeded", async () => {
    vi.mocked(mergeGraphmyanythingServer).mockImplementationOnce(() => {
      throw new Error("Fix fixture.json and retry setup.");
    });
    expect(await runSetup({ clientArg: "cursor" })).toBe(1);
    expect(console.error).toHaveBeenLastCalledWith("Fix fixture.json and retry setup.");
    expect(question).not.toHaveBeenCalled();
    expect(linkDeviceAndSync).not.toHaveBeenCalled();
  });
});
