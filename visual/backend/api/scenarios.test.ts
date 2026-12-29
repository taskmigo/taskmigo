import assert from "node:assert/strict";
import test from "node:test";

import type { Span } from "#/generated/models.ts";
import { assertLocated, peopleQueryAnalysis, visualQueryAnalysis } from "./scenarios.ts";

const samples = [
  "",
  "object.status",
  "object.status ==",
  'object.status == "ACTIVE" &&\nobject.user',
  'object.status == "ACTIVE" && contains(object.username, "a")',
  "object.status == 5",
  'object.estimate >= "five"',
  'object.status == "Open" &&\nobject.est',
  'object.status == "Open" && (object.estimate >= 5 || object.estimate == null)',
];

// Written independently of the mock's own guard, so a mistake in either shows up here.
function outside(source: string, span: Required<Span>) {
  const lines = source.split("\n");
  const bad = (line: number, column: number) =>
    !(line >= 1 && line <= lines.length && column >= 0 && column <= lines[line - 1]!.length);

  return bad(span.startLine, span.startColumn) || bad(span.endLine, span.endColumn);
}

for (const [name, analyze] of [
  ["People", peopleQueryAnalysis],
  ["Ticket", visualQueryAnalysis],
] as const) {
  test(name + " analysis keeps every diagnostic span inside the source", () => {
    for (const source of samples) {
      for (const { span } of analyze(source).diagnostics) {
        assert.equal(outside(source, span), false, JSON.stringify({ source, span }));
      }
    }
  });
}

test("diagnostics underline the offending text", () => {
  const underlined = (source: string, analysis: ReturnType<typeof peopleQueryAnalysis>) => {
    const { span } = analysis.diagnostics[0]!;
    const line = source.split("\n")[span.startLine - 1]!;

    return line.slice(span.startColumn, span.endColumn);
  };

  assert.equal(underlined("object.status == 5", peopleQueryAnalysis("object.status == 5")), "5");
  assert.equal(underlined('object.estimate >= "five"', visualQueryAnalysis('object.estimate >= "five"')), '"five"');
});

test("a span that lies outside the source is rejected", () => {
  const diagnostic = (span: Required<Span>) => ({ diagnostics: [{ category: "TypeError", message: "x", span }] });
  const span = { startLine: 1, startColumn: 18, endLine: 1, endColumn: 19 };

  assert.throws(() => assertLocated("object.status == 5", diagnostic(span)), /outside the source/);
  assert.throws(
    () => assertLocated("abc", diagnostic({ startLine: 2, startColumn: 0, endLine: 2, endColumn: 0 })),
    /outside the source/,
  );
  assert.throws(
    () => assertLocated("abc", diagnostic({ startLine: 1, startColumn: 2, endLine: 1, endColumn: 1 })),
    /ends before it starts/,
  );
  assert.deepEqual(
    assertLocated("abc", diagnostic({ startLine: 1, startColumn: 3, endLine: 1, endColumn: 3 })).diagnostics.length,
    1,
  );
});
