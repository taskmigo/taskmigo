import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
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
