import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { GMA_TOOL_CATALOG } from "../src/tool-catalog.js";
import { REGISTERED_MCP_TOOL_NAMES } from "../src/registered-tools.js";

const repoRoot = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../..",
);

const CATALOG_NAMES = [...GMA_TOOL_CATALOG.map((t) => t.name)].sort();

function toolsRegisteredInMcpServerSource(): string[] {
  const src = fs.readFileSync(
    path.join(repoRoot, "packages/mcp-server/src/mcp-server.ts"),
    "utf8",
  );
  const names: string[] = [];
  const re = /server\.registerTool\(\s*"([^"]+)"/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src))) {
    names.push(m[1]);
  }
  return names;
}

function parseMarkdownToolTable(
  content: string,
  allowed: ReadonlySet<string>,
): string[] | null {
  const toolsHeading = content.match(/^## (?:MCP )?tools\b[^\n]*$/im);
  const searchFrom = toolsHeading?.index ?? 0;
  const tail = content.slice(searchFrom);
  const tableStart = tail.search(
    /\n\|[^\n]*Tool[^\n]*\|\n\|[-| :]+\|\n(?:\|[^\n]+\n)+/,
  );
  if (tableStart < 0) return null;
  const slice = tail.slice(tableStart);
  const rows = slice.match(/^\|[^\n]+/gm) ?? [];
  const names: string[] = [];
  for (const row of rows) {
    if (/^[\|:\-\s]+$/.test(row.replace(/\|/g, "").trim())) continue;
    const bold = row.match(/^\|\s*\*\*(\w+)\*\*/);
    const code = row.match(/^\|\s*`(\w+)`/);
    const name = bold?.[1] ?? code?.[1];
    if (name && allowed.has(name)) names.push(name);
  }
  return names.length ? names : null;
}

const REGISTERED_SET = new Set<string>(REGISTERED_MCP_TOOL_NAMES);

const DOC_TABLE_FILES = [
  "README.md",
  "packages/mcp-server/README.md",
  "docs/agent-guide.md",
];

const STALE_TOOL_COUNT_RE =
  /\b(?:five tools|The five tools|5 tools|five MCP tools)\b/i;

const DOC_SCAN_ROOTS = ["README.md", "packages/mcp-server/README.md", "docs"];

function listMarkdownUnder(rel: string): string[] {
  const abs = path.join(repoRoot, rel);
  if (fs.statSync(abs).isFile()) return [rel];
  const out: string[] = [];
  for (const ent of fs.readdirSync(abs, { withFileTypes: true })) {
    if (ent.isDirectory() && ent.name !== "node_modules") {
      out.push(...listMarkdownUnder(path.join(rel, ent.name)));
    } else if (ent.isFile() && ent.name.endsWith(".md")) {
      out.push(path.join(rel, ent.name));
    }
  }
  return out;
}

describe("docs and facts align with registered MCP tools", () => {
  it("tool-catalog, registered-tools, and mcp-server.ts agree on tool names", () => {
    const fromSource = toolsRegisteredInMcpServerSource();
    expect(fromSource).toEqual([...REGISTERED_MCP_TOOL_NAMES]);
    expect([...REGISTERED_MCP_TOOL_NAMES].sort()).toEqual(CATALOG_NAMES);
    expect(GMA_TOOL_CATALOG.map((t) => t.name)).toEqual([
      ...REGISTERED_MCP_TOOL_NAMES,
    ]);
  });

  it("facts.json tools.names and count match registration", () => {
    const facts = JSON.parse(
      fs.readFileSync(path.join(repoRoot, "facts/facts.json"), "utf8"),
    ) as { tools: { count: number; names: string[] } };
    expect(facts.tools.names).toEqual([...REGISTERED_MCP_TOOL_NAMES]);
    expect(facts.tools.count).toBe(REGISTERED_MCP_TOOL_NAMES.length);
  });

  it.each(DOC_TABLE_FILES)(
    "%s tools table lists every registered tool",
    (rel) => {
      const content = fs.readFileSync(path.join(repoRoot, rel), "utf8");
      const tableTools = parseMarkdownToolTable(content, REGISTERED_SET);
      expect(tableTools).not.toBeNull();
      expect([...new Set(tableTools!)].sort()).toEqual(CATALOG_NAMES);
    },
  );

  it("repo docs do not hardcode stale tool counts", () => {
    const files = DOC_SCAN_ROOTS.flatMap((r) => listMarkdownUnder(r));
    const hits: string[] = [];
    for (const rel of files) {
      const content = fs.readFileSync(path.join(repoRoot, rel), "utf8");
      if (STALE_TOOL_COUNT_RE.test(content)) {
        hits.push(rel);
      }
    }
    expect(hits).toEqual([]);
  });

  it("registry copy does not enumerate every MCP tool name", () => {
    const facts = JSON.parse(
      fs.readFileSync(path.join(repoRoot, "facts/facts.json"), "utf8"),
    ) as { copy: { registryDescription: string; repoAbout: string } };
    const listed = CATALOG_NAMES.filter((name) =>
      facts.copy.registryDescription.includes(name),
    );
    expect(listed.length).toBeLessThan(CATALOG_NAMES.length);
    const repoListed = CATALOG_NAMES.filter((name) =>
      facts.copy.repoAbout.includes(name),
    );
    expect(repoListed.length).toBe(0);
  });
});