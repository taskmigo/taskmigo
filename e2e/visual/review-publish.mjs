import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

import { prepare, renderSummary } from "./review-report.mjs";

const bot = [
  "-c",
  "user.name=github-actions",
  "-c",
  "user.email=41898282+github-actions[bot]@users.noreply.github.com",
];

function command(program, args, options = {}) {
  return execFileSync(program, args, { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"], ...options }).trim();
}

const evidenceLink = (env, label) =>
  "[" +
  label +
  "](https://github.com/" +
  env.GITHUB_REPOSITORY +
  "/actions/runs/" +
  env.GITHUB_RUN_ID +
  "/artifacts/" +
  env.ARTIFACT_ID +
  ")";

/**
 * Publish the visual review pages as one immutable commit on a review branch, then write the Summary.
 *
 * The caller owns the only write credential. Each PR snapshot is an independent root commit, and the push
 * lease also rejects a deleted branch. A pull request that closed or moved on is never published or left behind.
 */
export function publishReview({
  env,
  evidence,
  review,
  canonical,
  remote = "https://github.com/" + env.GITHUB_REPOSITORY + ".git",
  git = (...args) => command("git", ["-C", review, ...args]),
  gh = (...args) => command("gh", args),
  prepareReview = prepare,
  summarize = renderSummary,
  readMetadata = () => JSON.parse(readFileSync(join(review, "report.json"), "utf8")),
  hasImages = () => existsSync(join(review, "images")),
  warn = (message) => console.log("::warning::" + message),
  appendSummary,
}) {
  const pull = env.PR_NUMBER ?? "";
  assert(pull === "" || /^\d+$/.test(pull), "Invalid pull request number");
  assert(/^\d+$/.test(env.GITHUB_RUN_ID) && /^\d+$/.test(env.GITHUB_RUN_ATTEMPT), "Invalid run identity");
  const ref =
    "refs/heads/visual-review/" + (pull ? "pr-" + pull + "-" : "") + env.GITHUB_RUN_ID + "-" + env.GITHUB_RUN_ATTEMPT;
  const pullEndpoint = "repos/" + env.GITHUB_REPOSITORY + "/pulls/" + pull;

  prepareReview(evidence, review, { canonical, capture: env.CAPTURE ?? "", comparison: env.COMPARISON ?? "" });
  git("init", "--quiet");
  git("add", "--", "README.md", "reviews");
  if (hasImages()) git("add", "--", "images");
  gh("auth", "setup-git");

  let previous = "";
  if (git("ls-remote", "--refs", remote, ref)) {
    git("fetch", "--quiet", "--no-tags", remote, ref);
    previous = git("rev-parse", "FETCH_HEAD");
  }
  const commit = git(
    ...bot,
    "commit-tree",
    git("write-tree"),
    ...(!pull && previous ? ["-p", previous] : []),
    "-m",
    "Visual review " + env.GITHUB_RUN_ID + " attempt " + env.GITHUB_RUN_ATTEMPT,
  );

  if (pull && gh("api", pullEndpoint, "--jq", "[.state, .head.sha] | @tsv") !== "open\t" + env.SOURCE_SHA) {
    appendSummary(
      "## Visual review publication skipped\n\nThe pull request is closed or the tested revision is no longer current. " +
        evidenceLink(env, "Download the original evidence") +
        ".\n",
    );

    return "stale";
  }

  git("push", "--force-with-lease=" + ref + ":" + previous, remote, commit + ":" + ref);

  if (pull && gh("api", pullEndpoint, "--jq", ".state") === "closed") {
    // Closure can race with publication. Never delete a newer report.
    try {
      git("push", "--force-with-lease=" + ref + ":" + commit, remote, ":" + ref);
    } catch {
      warn("Review ref changed or was already removed; scheduled cleanup will reconcile it.");
    }
    appendSummary(
      "## Visual review publication skipped\n\nThe pull request closed during publication. The original evidence remains in the artifact.\n",
    );

    return "closed";
  }

  if (pull) {
    try {
      const prefix = "refs/heads/visual-review/pr-" + pull;
      const snapshots = git("ls-remote", "--refs", remote, prefix + "-*", prefix)
        .split("\n")
        .filter(Boolean)
        .map((line) => line.split("\t"))
        .filter(
          ([sha, name]) =>
            /^[a-f0-9]{40}$/.test(sha) &&
            (name === prefix || (name.startsWith(prefix + "-") && /^\d+-\d+$/.test(name.slice(prefix.length + 1)))),
        )
        .sort((a, b) => {
          const rank = (name) =>
            name === prefix
              ? [0, 0]
              : name
                  .slice(prefix.length + 1)
                  .split("-")
                  .map(Number);
          const [ar, aa] = rank(a[1]);
          const [br, ba] = rank(b[1]);
          return br - ar || ba - aa;
        });
      for (const [sha, name] of snapshots.slice(5)) {
        git("push", "--force-with-lease=" + name + ":" + sha, remote, ":" + name);
      }
    } catch {
      warn("Snapshot pruning failed; scheduled cleanup will reconcile it.");
    }
  }

  appendSummary(
    summarize(readMetadata(), {
      repository: env.GITHUB_REPOSITORY,
      sourceSha: env.SOURCE_SHA,
      runId: env.GITHUB_RUN_ID,
      attempt: env.GITHUB_RUN_ATTEMPT,
      artifactId: env.ARTIFACT_ID,
      comparison: env.COMPARISON,
      commit,
    }),
  );

  return "published";
}

/** Publish, and on any failure explain it in the Summary without changing the comparison result. */
export function publishOrExplain(options) {
  try {
    return publishReview(options);
  } catch (error) {
    try {
      options.appendSummary(
        "## Visual review publication failed\n\nThe original comparison result is unchanged. Inspect the publication log and " +
          evidenceLink(options.env, "download the visual evidence") +
          ".\n",
      );
    } catch (summaryError) {
      // Never let an unwritable Summary hide the real publication failure.
      console.error("::warning::Could not write the failure Summary: " + summaryError.message);
    }

    throw error;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const [evidence, review, canonical] = process.argv.slice(2);
  assert(evidence && review && canonical, "Usage: review-publish.mjs <evidence> <review output> <baseline directory>");
  publishOrExplain({
    env: process.env,
    evidence,
    review: resolve(review),
    canonical,
    appendSummary: (text) => appendFileSync(process.env.GITHUB_STEP_SUMMARY, text),
  });
}
