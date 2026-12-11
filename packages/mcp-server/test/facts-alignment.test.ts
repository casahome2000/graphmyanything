import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";

const repoRoot = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../..",
);
const factsPath = path.join(repoRoot, "facts/facts.json");
const benchmarkTiktoken = path.join(
  repoRoot,
  "benchmarks/token-benchmark/node_modules/js-tiktoken",
);

const canRunCanonicalMeasurement = fs.existsSync(benchmarkTiktoken);

describe.skipIf(!canRunCanonicalMeasurement)(
  "facts/facts.json vs live measurement",
  () => {
    it("benchmark and tools.listTokens match canonical measurement", async () => {
      const canonicalFactsUrl = pathToFileURL(
        path.join(repoRoot, "benchmarks/token-benchmark/canonical-facts.js"),
      ).href;
      const { measureCanonicalFacts } = await import(canonicalFactsUrl);
      const facts = JSON.parse(fs.readFileSync(factsPath, "utf8"));
      const measured = measureCanonicalFacts();
      expect(facts.tools.listTokens).toBe(measured.listTokens);
      expect(facts.benchmark).toEqual(measured.benchmark);
    });
  },
);

describe("facts alignment prerequisites", () => {
  it("documents when canonical benchmark measurement is skipped", () => {
    if (canRunCanonicalMeasurement) {
      expect(fs.existsSync(factsPath)).toBe(true);
    } else {
      expect(
        fs.existsSync(path.join(repoRoot, "benchmarks/token-benchmark/package.json")),
      ).toBe(true);
    }
  });
});