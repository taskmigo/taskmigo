import { execFileSync, spawnSync } from "node:child_process";
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import yargs from "yargs/yargs";
import { hideBin } from "yargs/helpers";
import {
  applyVersionPlan,
  git,
  lintCommitRange,
  planVersion,
  verifyMirrors,
  verifyPlan,
} from "./versioning/version.mjs";
import { createFragment, renderChangelog, renderPRChangelog } from "./versioning/changelog.mjs";
import { prepareRelease, verifyMergedRelease, verifyReleasePR } from "./versioning/release-plan.mjs";
import { ensureReleasePR } from "./versioning/prepare-remote.mjs";
import { preflight, preflightChecks, resolveBase } from "./preflight.mjs";
import { findTests, impact, listCases, loadCatalogue, runCases, showCase } from "./cases/cases.mjs";
import { caseEvidence, requirementCoverage } from "./cases/evidence.mjs";
import {
  collect,
  executions,
  expectedResults,
  merge,
  sources,
  summarize as summarizeResults,
  totals,
} from "./test-report/results.mjs";
import { readReports as readMutationReports, summarize as summarizeMutation } from "./mutation/summary.mjs";

const repositoryRoot = fileURLToPath(new URL("../", import.meta.url));
const sha = { type: "string", demandOption: true, describe: "Full immutable Git commit SHA" };
const output = { type: "string", describe: "Write output to a file instead of stdout" };
const headRef = { type: "string", demandOption: true, describe: "Actual PR source branch" };

function range(args) {
  return args.option("base", sha).option("head", sha);
}

function versionRange(args) {
  return range(args).option("base-ref", { type: "string", demandOption: true, describe: "Actual PR target branch" });
}

function rootOf(args) {
  return resolve(args.root);
}

const print = (value) => process.stdout.write(JSON.stringify(value) + "\n");
const runners = ["vitest", "junit", "playwright-e2e", "playwright-visual"];
const ids = (cmd) => cmd.positional("ids", { type: "string", array: true, describe: "Test Case IDs" });
const source = (cmd) =>
  cmd.option("source", { type: "array", string: true, choices: runners, describe: "Limit discovery to these runners" });

// Build output of the runners goes to stderr, so that stdout holds only the JSON answer.
function spawnRunner({ command, args, cwd, environment }, root) {
  return spawnSync(command, args, {
    cwd: resolve(root, cwd),
    env: { ...process.env, ...environment },
    stdio: ["ignore", 2, 2],
  }).status;
}

function emit(value, path) {
  if (path) writeFileSync(path, value);
  else process.stdout.write(value);
}

async function calculate(args) {
  return planVersion(rootOf(args), args.base, args.head, args.baseRef);
}

function summarize(plan) {
  console.log("Version " + plan.version + "; changed mirrors: " + plan.changes.length);
}

const cli = yargs(hideBin(process.argv))
  .scriptName("repo")
  .usage("$0 <command>")
  .option("root", { type: "string", default: repositoryRoot, describe: "Repository checkout" })
  .command("version <command>", "Plan, verify or synchronize application versions", (args) =>
    args
      .command(
        "plan",
        "Calculate a read-only JSON synchronization plan",
        (cmd) => versionRange(cmd).option("output", output),
        async (args) => {
          emit(JSON.stringify(await calculate(args), null, 2) + "\n", args.output);
        },
      )
      .command(
        "verify",
        "Verify the committed PR version policy",
        (cmd) => versionRange(cmd).option("head-ref", headRef),
        async (args) => {
          if (args.headRef.startsWith("release/")) {
            if (args.baseRef !== "next") throw new Error("Release PR must target next");
            const plan = await verifyReleasePR(rootOf(args), args.base, args.head, args.headRef);
            console.log("Verified Release PR " + plan.version);
          } else {
            const plan = await calculate(args);
            verifyPlan(plan);
            summarize(plan);
          }
        },
      )
      .command(
        "prepare",
        "Prepare version mirrors and complete release notes on a clean checkout",
        (cmd) => cmd.option("base", sha),
        async (args) => {
          const plan = await prepareRelease(rootOf(args), args.base);
          console.log(plan.version);
        },
      )
      .command(
        "prepare-pr",
        "Create or reuse a verified release branch and pull request",
        (cmd) =>
          cmd
            .option("base", sha)
            .option("head-ref", headRef)
            .option("repository", { type: "string", demandOption: true, describe: "GitHub owner/repository" })
            .option("body-file", { type: "string", demandOption: true, describe: "Release PR description file" })
            .option("refresh", { type: "boolean", default: false, describe: "Replace a verified stale proposal" }),
        async (args) => {
          const root = rootOf(args);
          const bodyFile = resolve(args.bodyFile);
          readFileSync(bodyFile);
          const head = git(root, "rev-parse", "HEAD").trim();
          await verifyReleasePR(root, args.base, head, args.headRef);
          console.log(
            await ensureReleasePR({
              root,
              base: args.base,
              branch: args.headRef,
              bodyFile,
              repository: args.repository,
              refresh: args.refresh,
            }),
          );
        },
      )
      .command("sync", "Synchronize version files in the working tree", versionRange, async (args) => {
        const plan = await calculate(args);
        applyVersionPlan(rootOf(args), plan);
        summarize(plan);
      })
      .command("lint", "Validate non-merge commit messages", range, async (args) => {
        const count = await lintCommitRange(rootOf(args), args.base, args.head);
        console.log("Validated " + count + " non-merge commit messages");
      })
      .command(
        "mirrors",
        "Verify committed version mirrors",
        (cmd) => cmd.option("head", sha),
        (args) => {
          console.log("Verified version " + verifyMirrors(rootOf(args), args.head));
        },
      )
      .command(
        "verify-merge",
        "Verify the original Release PR and exact two-parent merge",
        (cmd) => range(cmd).option("merge", sha).option("head-ref", headRef),
        async (args) => {
          const plan = await verifyMergedRelease(rootOf(args), args.base, args.head, args.merge, args.headRef);
          console.log("Verified merged version " + plan.version);
        },
      )
      .demandCommand(1)
      .strict(),
  )
  .command("changelog <command>", "Author or preview Changie fragments", (args) =>
    args
      .command(
        "new",
        "Create a change fragment with the native Changie CLI",
        (cmd) =>
          cmd
            .option("kind", { type: "string", describe: "Change category key" })
            .option("body", { type: "string", describe: "Reader-oriented change description" })
            .option("interactive", { type: "boolean", default: true, describe: "Prompt for missing values" })
            .option("editor", { type: "boolean", default: false, describe: "Edit description using EDITOR" }),
        (args) => {
          const options = ["--interactive=" + args.interactive];
          if (args.kind !== undefined) options.push("--kind", args.kind);
          if (args.body !== undefined) options.push("--body", args.body);
          if (args.editor) options.push("--editor");
          createFragment(rootOf(args), options);
        },
      )
      .command(
        "preview-pr",
        "Validate and render exactly one new fragment for an ordinary PR",
        (cmd) => range(cmd).option("output", output),
        (args) => emit(renderPRChangelog(rootOf(args), args.base, args.head), args.output),
      )
      .command(
        "preview",
        "Validate and render only new fragments in the commit range",
        (cmd) => range(cmd).option("output", output),
        (args) => emit(renderChangelog(rootOf(args), args.base, args.head), args.output),
      )
      .demandCommand(1)
      .strict(),
  )
  .command("cases <command>", "Query Test Cases with JSON output", (args) =>
    args
      .command(
        "list",
        "List cases that match every given filter",
        (cmd) =>
          cmd
            .option("requirement", { type: "string" })
            .option("feature", { type: "string" })
            .option("layer", { type: "string", choices: ["unit", "integration", "browser", "visual", "e2e"] })
            .option("risk", { type: "string", choices: ["high", "medium", "low"] })
            .option("status", { type: "string", choices: ["automated", "missing"], describe: "By @automated" })
            .option("rule", { type: "string" })
            .option("file", { type: "string", describe: "Catalogue name, such as tickets" })
            .option("limit", { type: "number", default: 50 }),
        (args) => print(listCases(loadCatalogue(rootOf(args)), args)),
      )
      .command("show <ids..>", "Show whole cases with their fingerprint", ids, (args) => {
        const catalogue = loadCatalogue(rootOf(args));
        for (const id of args.ids) print(showCase(catalogue, id));
      })
      .command(
        "tests <ids..>",
        "Find the tests that declare cases, through native discovery",
        (cmd) => source(ids(cmd)),
        async (args) => {
          const root = rootOf(args);
          const found = await findTests(loadCatalogue(root), root, args.ids, { requested: args.source });
          for (const item of found) print(item);
        },
      )
      .command(
        "evidence [ids..]",
        "Join the catalogue, native discovery, one run's results and Quality Control for cases",
        (cmd) =>
          source(ids(cmd))
            .option("requirement", { type: "string", describe: "Every case of this requirement, with its coverage" })
            .option("results", { type: "string", describe: "allure-evidence.json of a run of this revision" })
            .option("qc", { type: "string", describe: "Quality Control's record of the cases it verified" }),
        async (args) => {
          const root = rootOf(args);
          const catalogue = loadCatalogue(root);
          const selected = args.requirement
            ? listCases(catalogue, { requirement: args.requirement }).cases.map((item) => item.id)
            : (args.ids ?? []);
          if (!selected.length) throw new Error("Name Test Case IDs, or a requirement that has cases.");
          const read = (file) => (file ? JSON.parse(readFileSync(file, "utf8")) : undefined);
          const options = { requested: args.source, results: read(args.results), qc: read(args.qc) };
          const entries = await caseEvidence(catalogue, root, selected, options);
          for (const entry of entries) print(entry);
          if (args.requirement) for (const line of requirementCoverage(entries, [args.requirement])) print(line);
        },
      )
      .command(
        "impact",
        "List cases that the changes since a base commit can affect",
        (cmd) => source(cmd.option("base", sha)),
        async (args) => {
          const root = rootOf(args);
          print(await impact(loadCatalogue(root), root, args.base, { requested: args.source }));
        },
      )
      .command(
        "run <ids..>",
        "Run the tests that declare cases and fail when none ran",
        (cmd) =>
          source(ids(cmd)).option("red", { type: "boolean", describe: "Expect the tests to run and fail, as RED" }),
        async (args) => {
          const root = rootOf(args);
          const options = { requested: args.source, spawn: spawnRunner, red: args.red };
          const results = await runCases(loadCatalogue(root), root, args.ids, options);
          for (const item of results) print(item);
          if (results.some((item) => item.outcome !== (args.red ? "red" : "passed"))) process.exitCode = 1;
        },
      )
      .demandCommand(1)
      .strict(),
  )
  .command("report <command>", "Collect and merge test execution results", (args) =>
    args
      .command(
        "collect",
        "Keep only the uploadable fields of one job's raw Allure results",
        (cmd) =>
          cmd
            .option("input", { type: "string", demandOption: true, describe: "Raw Allure results directory" })
            .option("output", { type: "string", demandOption: true, describe: "Directory to upload" })
            .option("source", { type: "string", choices: sources, demandOption: true })
            .option("variant", { type: "string", demandOption: true, describe: "Job or browser variant" })
            .option("job-status", { type: "string", demandOption: true, describe: "success, failure or cancelled" })
            .option("sha", sha)
            .option("run-id", { type: "string", demandOption: true })
            .option("run-attempt", { type: "string", default: "1" })
            .option("pull-request", { type: "string" })
            .option("status-only", { type: "boolean", describe: "Report the job status of tests without a reporter" }),
        (args) => {
          const manifest = collect(args);
          console.log(args.source + " (" + args.variant + "): " + manifest.results + " results");
        },
      )
      .command(
        "merge",
        "Join the uploaded results of one run for Allure",
        (cmd) =>
          cmd
            .option("input", { type: "string", demandOption: true, describe: "Downloaded artifacts" })
            .option("output", { type: "string", demandOption: true, describe: "Joined Allure results" })
            .option("sha", sha)
            .option("head-sha", { type: "string", describe: "Pull request head that the tested commit merges" })
            .option("run-id", { type: "string", demandOption: true })
            .option("run-attempt", { type: "string", demandOption: true, describe: "Attempt that builds the report" })
            .option("expected", { type: "array", string: true, default: [], choices: sources })
            .option("selection", { type: "string", describe: "CI selection JSON, which adds expected sources" })
            .option("summary", { type: "string", describe: "Write the Markdown summary" })
            .option("evidence", { type: "string", describe: "Write the machine-readable evidence" }),
        (args) => {
          const selected = args.selection ? JSON.parse(args.selection).selected : [];
          const named = args.expected.map((source) => ({ source }));
          // Only a pull request has a head of its own.
          const required = expectedResults(selected, { pullRequest: Boolean(args.headSha) });
          const merged = merge({ ...args, expected: [...named, ...required] });
          const reused = args.selection ? (JSON.parse(args.selection).reused ?? []) : [];
          const text = summarizeResults({ ...merged, reused });
          if (args.summary) writeFileSync(args.summary, text);
          else process.stdout.write(text);
          if (args.evidence) {
            const { results, ...rest } = merged;
            writeFileSync(
              args.evidence,
              JSON.stringify({
                schema: 1,
                ...rest,
                runAttempt: args.runAttempt,
                ...(args.headSha ? { headSha: args.headSha } : {}),
                // Their tests did not run again, so their cases have no result here.
                ...(reused.length ? { reused } : {}),
                totals: totals(results),
                executions: executions(results),
              }) + "\n",
            );
          }
        },
      )
      .demandCommand(1)
      .strict(),
  )
  .command(
    "preflight",
    "Run the quick CI checks on the current commit before pushing it",
    (cmd) => cmd.option("base-ref", { type: "string", default: "next", describe: "Actual PR target branch" }),
    async (args) => {
      const root = rootOf(args);
      const versionPolicy = async (base, head) => {
        verifyPlan(await planVersion(root, base, head, args.baseRef));
        renderPRChangelog(root, base, head);
      };
      const base = resolveBase(root, args.baseRef);
      const checks = preflightChecks(root, { base, baseRef: args.baseRef }, versionPolicy);
      if (!(await preflight(checks))) throw new Error("CI would reject this commit");
    },
  )
  .command(
    "mutation",
    "Summarize the mutation reports that Stryker and PIT left in the checkout",
    (args) => args.option("summary", { type: "string", describe: "Append the Markdown summary to this file" }),
    (args) => {
      const reports = readMutationReports(repositoryRoot);
      // A run that wrote nothing must not read as a run that found nothing.
      if (!reports.length) throw new Error("No mutation report found; run the mutation tests first");
      const summary = summarizeMutation(reports);
      if (args.summary) appendFileSync(args.summary, summary);
      process.stdout.write(summary);
    },
  )
  .command(
    "test",
    "Run versioning and release regression tests",
    () => {},
    () => {
      execFileSync(process.execPath, ["--test", "scripts/*.test.mjs", "scripts/versioning/*.test.mjs"], {
        cwd: repositoryRoot,
        stdio: "inherit",
      });
    },
  )
  .demandCommand(1)
  .strict()
  .help()
  .version(false)
  .wrap(100);

try {
  await cli.parseAsync();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
