#!/usr/bin/env node
/**
 * Fail CI if Node is below the Dec 9, 2026 security patch floor for its major line.
 * @see https://nodejs.org/en/blog/vulnerability/december-2026-security-releases
 */
const parts = process.versions.node.split(".").map((s) => Number(s));
const major = parts[0];
const minor = parts[1] ?? 0;
const patch = parts[2] ?? 0;

/** @type {Record<number, [number, number, number]>} */
const FLOOR_BY_MAJOR = {
  22: [22, 24, 0],
  24: [24, 24, 0],
  26: [26, 15, 0],
};

function belowFloor(current, floor) {
  if (current[0] !== floor[0]) return current[0] < floor[0];
  if (current[1] !== floor[1]) return current[1] < floor[1];
  return current[2] < floor[2];
}

const floor = FLOOR_BY_MAJOR[major];
if (floor) {
  const current = [major, minor, patch];
  if (belowFloor(current, floor)) {
    console.error(
      `::error::Node ${process.versions.node} is below the patched floor ` +
        `${floor.join(".")} for the v${major} line. Use setup-node with check-latest: true.`,
    );
    process.exit(1);
  }
}

console.log(`Node ${process.versions.node} OK (patched-floor check).`);