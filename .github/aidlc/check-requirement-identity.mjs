import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

import { parseRetirements, readRequirements, scanRequirements, validateIdentity } from "./requirement-identity.mjs";

const directory = "docs/product";
const registry = directory + "/retired-requirements.json";
const base = process.argv[2];

if (!base || !/^[a-f0-9]{40}$/.test(base) || /^0+$/.test(base)) {
  throw new Error("An exact existing base commit is required for requirement identity validation.");
}

function git(...args) {
  return execFileSync("git", args, { encoding: "utf8", maxBuffer: 16 * 1024 * 1024 });
}

const files = git("ls-tree", "-r", "--name-only", base, "--", directory).split("\n");
const current = scanRequirements(readRequirements(directory));
const retirements = parseRetirements(readFileSync(registry, "utf8"));
let errors;

if (files.includes(registry)) {
  const baseDocuments = Object.fromEntries(
    files.filter((path) => path.endsWith(".md")).map((path) => [path, git("show", base + ":" + path)]),
  );
  const previous = scanRequirements(baseDocuments);
  const oldRetirements = parseRetirements(git("show", base + ":" + registry));
  errors = [
    ...validateIdentity(new Set(previous.owners.keys()), previous, oldRetirements, oldRetirements),
    ...validateIdentity(new Set(previous.owners.keys()), current, oldRetirements, retirements),
  ];
} else {
  // PR #501 initializes the guard against exactly these reviewed product trees.
  // No general missing-registry bypass: any other unguarded base or modified baseline fails.
  // Remove this branch after the initial rollout has passed on next.
  const reviewedBase = "49859ffc405c7a0acbe82aadb0de60da512efca9";
  const reviewedBaseline = "254d653f764b062c9bccfbf715639ba7f87f17f2";
  const baseTree = git("rev-parse", base + ":" + directory).trim();
  const currentTree = git("rev-parse", "HEAD:" + directory).trim();
  if (baseTree !== reviewedBase || currentTree !== reviewedBaseline) {
    throw new Error("Requirement identity baseline differs from the reviewed initial rollout.");
  }

  git("diff", "--exit-code", "HEAD", "--", directory);
  errors = validateIdentity(new Set(), current, retirements, retirements);
}

if (errors.length) {
  for (const error of errors) process.stderr.write("Requirement identity: " + error + "\n");
  process.exitCode = 1;
} else {
  process.stdout.write("Requirement identity: " + current.owners.size + " active, " + retirements.size + " retired.\n");
}
