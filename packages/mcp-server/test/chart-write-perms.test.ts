import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { writeChartFile } from "../src/lib/svg-chart.js";

describe("writeChartFile permissions", () => {
  it("creates user-writable chart files and directories", () => {
    const dir = path.join(os.tmpdir(), `gma-chart-perms-${process.pid}`);
    fs.rmSync(dir, { recursive: true, force: true });
    const file = writeChartFile("test.metric", "<svg></svg>", dir);
    const stDir = fs.statSync(dir);
    const stFile = fs.statSync(file);
    expect(stDir.mode & 0o777).toBe(0o755);
    expect(stFile.mode & 0o777).toBe(0o644);
    fs.accessSync(file, fs.constants.W_OK);
  });
});