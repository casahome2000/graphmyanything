import { describe, expect, it } from "vitest";
import {
  MCP_SERVER_INSTRUCTIONS,
  MCP_SERVER_INSTRUCTIONS_TOKEN_CAP,
  mcpInstructionsTokenEstimate,
} from "../src/lib/usage-guide.js";

describe("MCP initialize instructions", () => {
  it(`stays at or under ${MCP_SERVER_INSTRUCTIONS_TOKEN_CAP} tokens (chars÷4)`, () => {
    expect(mcpInstructionsTokenEstimate()).toBeLessThanOrEqual(
      MCP_SERVER_INSTRUCTIONS_TOKEN_CAP,
    );
    expect(MCP_SERVER_INSTRUCTIONS.length).toBeGreaterThan(20);
  });

  it("contains inline guide hints without resources/read", () => {
    expect(MCP_SERVER_INSTRUCTIONS).not.toMatch(/resources\/read/);
    expect(MCP_SERVER_INSTRUCTIONS).toMatch(/one track call/i);
    expect(MCP_SERVER_INSTRUCTIONS).toMatch(/90 days/i);
    expect(MCP_SERVER_INSTRUCTIONS).toMatch(/Pro/i);
    expect(MCP_SERVER_INSTRUCTIONS).toMatch(/guide/i);
    expect(MCP_SERVER_INSTRUCTIONS).toMatch(
      /never read ~\/\.graphmyanything/i,
    );
  });
});