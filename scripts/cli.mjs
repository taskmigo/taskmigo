import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import yargs from "yargs/yargs";
import { hideBin } from "yargs/helpers";
import { applyVersionPlan, planVersion, verifyMirrors, verifyPlan } from "./versioning/version.mjs";

const repositoryRoot = fileURLToPath(new URL("../", import.meta.url));
const sha = { type: "string", demandOption: true, describe: "Full immutable Git commit SHA" };
const output = { type: "string", describe: "Write output to a file instead of stdout" };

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
      .command("plan", "Calculate a read-only JSON synchronization plan", (cmd) => versionRange(cmd).option("output", output), async (args) => {
        emit(JSON.stringify(await calculate(args), null, 2) + "\n", args.output);
      })
      .command("verify", "Verify the committed PR version policy", versionRange, async (args) => {
        const plan = await calculate(args);
        verifyPlan(plan);
        summarize(plan);
      })
      .command("sync", "Synchronize version files in the working tree", versionRange, async (args) => {
        const plan = await calculate(args);
        applyVersionPlan(rootOf(args), plan);
        summarize(plan);
      })
      .command("mirrors", "Verify committed version mirrors", (cmd) => cmd.option("head", sha), (args) => {
        console.log("Verified version " + verifyMirrors(rootOf(args), args.head));
      })
      .demandCommand(1)
      .strict(),
  )
  .command("test", "Run versioning and release regression tests", () => {}, () => {
    execFileSync(process.execPath, ["--test", "scripts/versioning/*.test.mjs"], { cwd: repositoryRoot, stdio: "inherit" });
  })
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
