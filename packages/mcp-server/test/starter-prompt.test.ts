import fs from "node:fs";
import { describe, expect, it } from "vitest";
import {
  GRAPHMYANYTHING_NPX_PACKAGE,
  GRAPHMYANYTHING_NPX_SYNC_CMD,
} from "../src/lib/npx-package.js";
import { STARTER_PROMPT } from "../src/lib/starter-prompt.js";

const root = new URL("../../../", import.meta.url);
const read = (file: string) => fs.readFileSync(new URL(file, root), "utf8");
const { copy } = JSON.parse(read("facts/facts.json"));
const docs = ["README.md", "packages/mcp-server/README.md", "docs/quickstart.md"];

function configExample(section: string) {
  const json = section.match(/```json\n([\s\S]*?)\n```/)?.[1];
  if (!json) throw new Error("Missing client configuration example");
  return JSON.parse(json);
}

it("keeps setup and the two canonical chart prompts aligned", () => {
  expect(copy.starterPrompt).toBe(
    "Use GraphMyAnything to save 12, 18, 15, 24 and 31 as daily values for demo.signups.count over the last five days, ending today. Make a line chart with share:false and give me the SVG path.",
  );
  expect(STARTER_PROMPT).toBe(copy.starterPrompt);
  expect(copy.hostedPrompt).toBe(
    "Use GraphMyAnything to chart the last seven days of demo.signups.count with share:true and return the live link.",
  );
});

describe.each(docs)("%s", (file) => {
  const doc = read(file);

  it("links to guided setup and the optional schedule with the correct source", () => {
    const source = file.startsWith("packages/") ? "npm" : "github";
    const links = [...doc.matchAll(/\]\((https:\/\/graphmyanything\.com\/docs\/quickstart\?[^)]+)\)/g)]
      .map((match) => new URL(match[1]!));
    expect(links.map((url) => url.hash)).toEqual(["", "#quickstart-schedules"]);
    for (const url of links) expect(url.searchParams.get("utm_source")).toBe(source);
  });

  it("starts with local setup and the saved-data follow-up before optional sharing", () => {
    const setup = `npx -y ${GRAPHMYANYTHING_NPX_PACKAGE} setup --no-sync`;
    expect(doc.match(/```bash\n([^\n]+)/)?.[1]).toBe(setup);
    let previous = -1;
    for (const step of [
      "Node.js 22.13+",
      setup,
      `<!-- fact:copy.starterPrompt -->${copy.starterPrompt}<!-- /fact -->`,
      "five points",
      "new chat",
      "read `demo.signups.count`",
      "What changed since day one?",
      "pending local history",
      GRAPHMYANYTHING_NPX_SYNC_CMD,
      `<!-- fact:copy.hostedPrompt -->${copy.hostedPrompt}<!-- /fact -->`,
    ]) {
      const position = doc.indexOf(step);
      expect(position, step).toBeGreaterThan(previous);
      previous = position;
    }
  });

  it("uses the portable config outside VS Code and servers with stdio in VS Code", () => {
    const [portable, vscode] = doc.split("### VS Code\n");
    expect(configExample(portable ?? "")).toEqual(JSON.parse(read(".mcp.json")));
    expect(configExample(vscode ?? "")).toEqual({
      servers: {
        graphmyanything: {
          type: "stdio",
          command: "npx",
          args: ["-y", GRAPHMYANYTHING_NPX_PACKAGE],
        },
      },
    });
  });
});