import { execFileSync } from "node:child_process";
import { verifyReleasePR } from "./release-plan.mjs";

function command(root, executable, args) {
  return execFileSync(executable, args, { cwd: root, encoding: "utf8" }).trim();
}

export async function ensureReleasePR({
  root,
  base,
  branch,
  bodyFile,
  repository,
  refresh = false,
  runGh,
  warn = console.warn,
}) {
  const git = (...args) => command(root, "git", args);
  const gh = runGh ?? ((...args) => command(root, "gh", args));
  const ref = "refs/heads/" + branch;
  const settings = "https://github.com/" + repository + "/settings/actions";
  const recovery = "https://github.com/" + repository + "/compare/next..." + branch + "?expand=1";
  const candidate = git("rev-parse", "HEAD");
  const parent = (sha) => git("show", "-s", "--format=%P", sha);
  const tree = (sha) => git("rev-parse", sha + "^{tree}");
  const message = (sha) => git("show", "-s", "--format=%B", sha);
  const remote = (name) => git("ls-remote", "--refs", "origin", name).split(/\s+/)[0];
  const assertBase = () => {
    if (remote("refs/heads/next") !== base) throw new Error("next advanced; prepare from its current revision");
  };

  git("check-ref-format", ref);
  const version = branch.replace(/^release\/v/, "");
  if (
    !branch.startsWith("release/v") ||
    parent(candidate) !== base ||
    message(candidate) !== "chore(release): prepare " + version
  ) {
    throw new Error("Expected a single prepared release commit on the exact next revision");
  }

  assertBase();
  let head = remote(ref);
  let replaceStale = false;
  if (head) {
    git("fetch", "--no-tags", "origin", ref);
    if (git("rev-parse", "FETCH_HEAD") !== head) throw new Error("Release branch changed concurrently");
    const oldBase = parent(head);
    if (oldBase !== base || tree(head) !== tree(candidate) || message(head) !== message(candidate)) {
      if (!refresh) {
        throw new Error(
          "Existing release branch differs from the current plan; inspect it and use refresh only for a stale proposal: " +
            recovery,
        );
      }
      if (
        oldBase === base ||
        !git("rev-list", "--first-parent", base).split("\n").includes(oldBase) ||
        message(head) !== message(candidate)
      ) {
        throw new Error("Refresh requires a single release commit on an older first-parent next revision");
      }
      await verifyReleasePR(root, oldBase, head, branch);
      replaceStale = true;
    }
  }

  const listPulls = () =>
    JSON.parse(
      gh(
        "pr",
        "list",
        "--repo",
        repository,
        "--head",
        branch,
        "--state",
        "open",
        "--limit",
        "100",
        "--json",
        "url,headRefOid,headRefName,baseRefName,isCrossRepository",
      ),
    ).filter((pr) => !pr.isCrossRepository && pr.headRefName === branch);
  const pulls = listPulls();
  const assertRefreshAllowed = (openPulls = listPulls()) => {
    if (remote("refs/tags/v" + version)) throw new Error("Cannot refresh a published release version");
    if (openPulls.length) {
      throw new Error("Cannot refresh a release branch with an open PR; close and review the old proposal first");
    }
  };
  if (replaceStale) assertRefreshAllowed(pulls);
  if (
    pulls.length > 1 ||
    (pulls.length === 1 && (!head || pulls[0].headRefOid !== head || pulls[0].baseRefName !== "next"))
  ) {
    throw new Error(
      "Existing release PR does not match the verified branch and next target; inspect it before retrying",
    );
  }

  const assertRefs = () => {
    assertBase();
    if (remote(ref) !== head) throw new Error("Release branch changed concurrently; rerun after inspecting it");
  };
  if (pulls.length === 1) {
    assertRefs();
    return pulls[0].url;
  }

  // The normal workflow token may not have Administration: read.
  let allowed;
  try {
    allowed = gh(
      "api",
      "repos/" + repository + "/actions/permissions/workflow",
      "--jq",
      ".can_approve_pull_request_reviews",
    );
  } catch {
    warn("Cannot read administrative PR-creation policy; verify " + settings);
  }
  if (allowed === "false") throw new Error("Enable GitHub Actions to create pull requests at " + settings);
  if (allowed !== undefined && allowed !== "true") warn("Unknown PR-creation policy; verify " + settings);

  assertRefs();
  if (!head || replaceStale) {
    if (replaceStale) assertRefreshAllowed();
    assertRefs();
    git("push", "--force-with-lease=" + ref + ":" + head, "origin", candidate + ":" + ref);
    head = candidate;
  }
  assertRefs();
  try {
    return gh(
      "pr",
      "create",
      "--repo",
      repository,
      "--base",
      "next",
      "--head",
      branch,
      "--title",
      "Release " + version,
      "--body-file",
      bodyFile,
    );
  } catch (error) {
    throw new Error(
      "Release branch preserved. Check PR-creation permission at " +
        settings +
        "; retry Prepare Release or inspect " +
        recovery +
        "\n" +
        error.message,
      { cause: error },
    );
  }
}
