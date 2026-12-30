// @module-tag feature/platform

import { readFileSync } from "node:fs";

import { expect, it } from "vitest";
import {
  isRemovedFromTelemetry,
  redactField,
  redactHeader,
  redactTelemetryField,
  redactTelemetryText,
  redactText,
  redactUrl,
  redactValue,
} from "./redaction";

const operations = {
  text: redactText,
  telemetryText: redactTelemetryText,
  field: redactField,
  telemetryField: redactTelemetryField,
  value: redactValue,
  url: redactUrl,
  header: redactHeader,
} as Record<string, (...input: unknown[]) => unknown>;

interface Case {
  name: string;
  operation: string;
  input: unknown[];
  expected: unknown;
}

// Shared with the server's `RedactionUnitTest`.
const cases = JSON.parse(
  readFileSync(new URL("../../../../../testing/redaction/cases.json", import.meta.url), "utf8"),
) as Case[];

it.each(cases)("$operation: $name", ({ operation, input, expected }) => {
  expect(operations[operation]?.(...input)).toEqual(expected);
});

it("masks a value that no rule can read", () => {
  expect(redactField("value", () => "secret")).toBe("[masked:undeclared]");
});

it("masks data nested too deeply to inspect", () => {
  let value: unknown = "secret";
  for (let depth = 0; depth < 40; depth++) {
    value = [value];
  }

  expect(JSON.stringify(redactField("value", value))).toContain("[masked:undeclared]");
});

it("masks the whole value when reading it fails", () => {
  const broken = {
    get title() {
      throw new Error("unreadable");
    },
  };

  expect(redactField("value", broken)).toBe("[masked:error]");
});

it("scans a long text without a sensitive value quickly", () => {
  const started = performance.now();
  redactTelemetryText("aB1-._%+".repeat(20_000));
  expect(performance.now() - started).toBeLessThan(2000);
});

it("removes request bodies and queries from telemetry", () => {
  expect(isRemovedFromTelemetry("url.query")).toBe(true);
  expect(isRemovedFromTelemetry("http.route")).toBe(false);
});
