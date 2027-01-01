import { spawn } from "node:child_process";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { Features } from "./tags";

const client = path.resolve(import.meta.dirname, "..");
const hanging = ["[hanging] blocks-in-a-test.fixture.ts", "[hanging] blocks-while-loading.fixture.ts"];

const finished = [
  "[healthy] blocks-in-a-test.fixture.ts",
  "[healthy] blocks-while-loading.fixture.ts",
  ...["healthy", "hanging"].flatMap((project) =>
    ["passes", "fails", "fails-to-load", "skipped"].map((file) => `[${project}] ${file}.fixture.ts`),
  ),
];

const marked = (log: string, mark: string) =>
  log
    .split("\n")
    .filter((line) => line.startsWith(`[test files] ${mark}`))
    .map((line) => line.slice(line.indexOf(": ") + 2));

/** The files of the newest report about files that have not finished. */
function newestReport(log: string): string[] {
  const reports = log.split("[test files] not finished:\n");
  if (reports.length < 2) {
    return [];
  }

  return marked(reports.at(-1) ?? "", "running for").toSorted();
}

/** Runs the fixture until its log settles, then kills it, so it has no chance to write anything more. */
async function killedRunLog(): Promise<string> {
  const run = spawn(
    process.execPath,
    ["node_modules/vitest/vitest.mjs", "run", "--config", "test/stalled-files-fixture/vitest.config.ts"],
    // A limit of the caller on the workers would leave none for the files that finish.
    { cwd: client, env: { ...process.env, VITEST_MAX_WORKERS: undefined } },
  );

  let log = "";
  const exited = new Promise((resolve) => run.once("close", resolve));
  try {
    await new Promise<void>((resolve, reject) => {
      const deadline = setTimeout(() => reject(new Error(`The log never settled:\n${log}`)), 30_000);

      const read = (chunk: Buffer) => {
        log += chunk.toString();
        if (marked(log, "finished").length < finished.length || newestReport(log).join("\n") !== hanging.join("\n")) {
          return;
        }

        clearTimeout(deadline);
        resolve();
      };

      run.stdout.on("data", read);
      run.stderr.on("data", read);
    });
  } finally {
    run.kill("SIGKILL");
    await exited;
  }

  return log;
}

describe("the log of a test run that is killed while files hang", { tags: [Features.Tooling] }, () => {
  let log = "";

  beforeAll(async () => {
    log = await killedRunLog();
  }, 40_000);

  it(
    "[#781] names each file that did not finish, with its project",
    { meta: { testcase: ["GENERAL-TC-0091:bB6L4KMW"] } },
    () => {
      expect(newestReport(log)).toContain(hanging[0]);
      expect(marked(log, "finished").toSorted()).toEqual(finished.toSorted());
    },
  );

  it("[#781] names a file that hangs while it loads", { meta: { testcase: ["GENERAL-TC-0092:B6tVEHsw"] } }, () => {
    expect(newestReport(log)).toContain(hanging[1]);
  });

  it(
    "logs a failed, unloadable or skipped file as finished",
    { meta: { testcase: ["GENERAL-TC-0093:jrldtaor"] } },
    () => {
      for (const file of ["fails", "fails-to-load", "skipped"]) {
        expect(marked(log, "finished")).toContain(`[healthy] ${file}.fixture.ts`);
        expect(newestReport(log)).not.toContain(`[healthy] ${file}.fixture.ts`);
      }
    },
  );
});
