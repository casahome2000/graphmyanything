import fs from "node:fs";
import path from "node:path";
import { resolveChartsDir } from "../paths.js";

export * from "../vendor/core/svg-chart.js";

function writeChartFileToDir(dir: string, metric: string, svg: string): string {
  fs.mkdirSync(dir, { recursive: true, mode: 0o755 });
  try {
    fs.chmodSync(dir, 0o755);
  } catch {
    // best-effort (may not own parent)
  }
  const safe = metric.replace(/[^a-zA-Z0-9._-]/g, "_");
  const file = path.join(dir, `${safe}-${Date.now()}.svg`);
  fs.writeFileSync(file, svg, { encoding: "utf8", mode: 0o644 });
  fs.chmodSync(file, 0o644);
  return file;
}

export class ChartWriteError extends Error {
  constructor(
    message: string,
    readonly cause?: unknown,
  ) {
    super(message);
    this.name = "ChartWriteError";
  }
}

export function writeChartFile(
  metric: string,
  svg: string,
  outDir?: string,
): string {
  const primary = outDir ?? resolveChartsDir();
  try {
    return writeChartFileToDir(primary, metric, svg);
  } catch (primaryErr) {
    const fallback = path.join(
      process.env.TMPDIR ?? "/tmp",
      "graphmyanything-charts",
    );
    try {
      const file = writeChartFileToDir(fallback, metric, svg);
      console.error(
        `[graphmyanything-mcp] chart write fell back to ${file} (primary ${primary} failed: ${
          primaryErr instanceof Error ? primaryErr.message : primaryErr
        })`,
      );
      return file;
    } catch (fallbackErr) {
      throw new ChartWriteError(
        `Could not write chart SVG (tried ${primary} and ${fallback})`,
        fallbackErr,
      );
    }
  }
}