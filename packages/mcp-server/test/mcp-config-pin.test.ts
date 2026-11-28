import { describe, expect, it } from "vitest";
import {
  findPinnedVersionInMcpConfig,
  semverLessThan,
} from "../src/setup/mcp-config-pin.js";

describe("mcp config pin helpers", () => {
  it("detects pinned semver in graphmyanything args", () => {
    const root = {
      mcpServers: {
        graphmyanything: {
          command: "/usr/bin/npx",
          args: ["-y", "graphmyanything-mcp@0.2.10"],
        },
      },
    };
    expect(findPinnedVersionInMcpConfig(root)).toBe("0.2.10");
  });

  it("returns null when args use @latest", () => {
    const root = {
      mcpServers: {
        graphmyanything: {
          command: "/usr/bin/npx",
          args: ["-y", "graphmyanything-mcp@latest"],
        },
      },
    };
    expect(findPinnedVersionInMcpConfig(root)).toBeNull();
  });

  it("compares semver", () => {
    expect(semverLessThan("0.2.10", "0.2.12")).toBe(true);
    expect(semverLessThan("0.2.12", "0.2.12")).toBe(false);
    expect(semverLessThan("0.3.0", "0.2.12")).toBe(false);
  });
});