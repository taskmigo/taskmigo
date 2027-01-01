import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import { readPit, readReports, summarize, tally } from "./mutation/summary.mjs";

const mutant = (status, line) => ({
  mutatorName: "ConditionalExpression",
  replacement: "false",
  status,
  location: { start: { line } },
});

const pit = (status, line) =>
  `<mutation detected='false' status='${status}' numberOfTestsRun='1'><mutatedClass>io.example.Rule$Inner</mutatedClass>` +
  `<lineNumber>${line}</lineNumber><description>negated a &lt;b&gt; check</description></mutation>`;

function checkout(context) {
  const root = mkdtempSync(join(tmpdir(), "mutation-"));
  context.after(() => rmSync(root, { recursive: true, force: true }));
  const stryker = join(root, "client/build/mutation");
  const pitest = join(root, "server/modules/rule/build/reports/pitest");
  mkdirSync(stryker, { recursive: true });
  mkdirSync(pitest, { recursive: true });
  writeFileSync(
    join(stryker, "mutation.json"),
    JSON.stringify({ files: { "src/url.ts": { mutants: [mutant("Killed", 1), mutant("Survived", 2)] } } }),
  );
  writeFileSync(
    join(pitest, "mutations.xml"),
    `<mutations>${pit("KILLED", 3)}${pit("NO_COVERAGE", 4)}${pit("TIMED_OUT", 5)}${pit("NON_VIABLE", 6)}</mutations>`,
  );
  return root;
}

test("reports of both tools share one vocabulary and score only valid mutants", (context) => {
  const [client, server] = readReports(checkout(context));
  assert.deepEqual([client.module, server.module], ["client", "server/modules/rule"]);
  assert.equal(tally(client.mutants).score, 50);
  assert.deepEqual(tally(server.mutants), {
    killed: 1,
    survived: 0,
    noCoverage: 1,
    timeout: 1,
    invalid: 1,
    ignored: 0,
    score: 66.7,
  });
});

test("the summary locates every undetected mutant and leaves out detected ones", (context) => {
  const text = summarize(readReports(checkout(context)));
  assert.match(text, /`client\/src\/url\.ts:2` survived: `ConditionalExpression: false`/u);
  assert.match(
    text,
    /`server\/modules\/rule\/src\/main\/java\/io\/example\/Rule\.java:4` noCoverage: `negated a <b> check`/u,
  );
  assert.doesNotMatch(text, /url\.ts:1|Rule\.java:3/u);
});

test("an unknown status fails instead of counting as detected", () => {
  assert.throws(() => readPit(pit("NEW_STATE", 1), "modules/rule"), { message: /Unknown mutant status/u });
});
