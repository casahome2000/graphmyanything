import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildMcpServerEntry,
  resolveNodePath,
} from "../src/setup/spawn-paths.js";
import { GRAPHMYANYTHING_NPX_PACKAGE } from "../src/lib/npx-package.js";

describe("buildMcpServerEntry", () => {
  it("uses absolute command path and @latest package", () => {
    const entry = buildMcpServerEntry();
    expect(path.isAbsolute(entry.command)).toBe(true);
    expect(entry.args.join(" ")).toContain(GRAPHMYANYTHING_NPX_PACKAGE);
  });

  it("node path is absolute", () => {
    expect(path.isAbsolute(resolveNodePath())).toBe(true);
  });
});