import assert from "node:assert/strict";
import test from "node:test";
import { compareProfiles } from "./compare-profiles.mjs";

function reports(revision, values) {
  return values.map((elapsedMs, repeat) => ({
    schemaVersion: 2,
    success: true,
    revision,
    harness: "harness",
    browser: "chromium",
    viewport: { width: 1440, height: 900 },
    scenario: "Ticket edit",
    mode: "benchmark",
    repeat,
    steps: [{ name: "Type", elapsedMs }],
  }));
}

test("compares matching medians and excludes the first repetition", () => {
  const result = compareProfiles(reports("base", [1000, 10, 20, 30]), reports("head", [999, 5, 10, 15]));
  assert.equal(result.rows[0].baseMedianMs, 20);
  assert.equal(result.rows[0].headMedianMs, 10);
  assert.equal(result.rows[0].deltaPercent, -50);
  assert.deepEqual(result.rows[0].headMs, [5, 10, 15]);
});

test("rejects missing samples, failed runs and mismatched harnesses", () => {
  const base = reports("base", [10, 10, 10, 10]);
  const head = reports("head", [10, 10, 10, 10]);
  assert.throws(() => compareProfiles(base, head.slice(1)), /Incomplete repetitions/);
  assert.throws(() => compareProfiles(base, [{ ...head[0], success: false }, ...head.slice(1)]), /Incomplete/);
  assert.throws(
    () =>
      compareProfiles(
        base,
        head.map((report) => ({ ...report, harness: "other" })),
      ),
    /Incompatible/,
  );
});

test("compares instrumentation only within the same revision", () => {
  const control = reports("revision", [100, 10, 20, 30]).map((report) => ({
    ...report,
    mode: "dev-control",
  }));
  const scan = reports("revision", [100, 20, 40, 60]).map((report) => ({
    ...report,
    mode: "scan",
  }));
  const options = { baseMode: "dev-control", headMode: "scan" };
  assert.equal(compareProfiles(control, scan, options).rows[0].deltaPercent, 100);
  assert.throws(
    () =>
      compareProfiles(
        control,
        scan.map((report) => ({ ...report, revision: "other" })),
        options,
      ),
    /same revision/,
  );
});
