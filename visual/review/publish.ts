import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

import { prepare, renderSummary, type ReviewMetadata } from "./report.ts";

const bot = [
  "-c",
  "user.name=github-actions",
  "-c",
  "user.email=41898282+github-actions[bot]@users.noreply.github.com",
];

function command(program: string, args: string[]) {
  return execFileSync(program, args, { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] }).trim();
}

/** The variables of the workflow run that publishes. */
export interface PublicationEnvironment {
  GITHUB_REPOSITORY: string;
  GITHUB_RUN_ID: string;
  GITHUB_RUN_ATTEMPT: string;
  SOURCE_SHA: string;
  ARTIFACT_ID: string;
  PR_NUMBER?: string;
  CAPTURE?: string;
  COMPARISON?: string;
}

/** The steps after `appendSummary` have a default. The tests replace them. */
export interface PublicationOptions {
  env: PublicationEnvironment;
  evidence: string;
  review: string;
  canonical: string;
  appendSummary: (text: string) => void;
  remote?: string;
  git?: (...args: string[]) => string;
  gh?: (...args: string[]) => string;
  prepareReview?: (...args: Parameters<typeof prepare>) => void;
  summarize?: typeof renderSummary;
  readMetadata?: () => ReviewMetadata;
  hasImages?: () => boolean;
  warn?: (message: string) => void;
}

const evidenceLink = (env: PublicationEnvironment, label: string) =>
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
}: PublicationOptions) {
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
        .map((line) => {
          const [sha = "", name = ""] = line.split("\t");
          return { sha, name };
        })
        .filter(
          ({ sha, name }) =>
            /^[a-f0-9]{40}$/.test(sha) &&
            (name === prefix || (name.startsWith(prefix + "-") && /^\d+-\d+$/.test(name.slice(prefix.length + 1)))),
        )
        .sort((a, b) => {
          const rank = (name: string) => {
            const [run = 0, attempt = 0] = name
              .slice(prefix.length + 1)
              .split("-")
              .map(Number);
            return { run, attempt };
          };
          const [first, second] = [rank(a.name), rank(b.name)];
          return second.run - first.run || second.attempt - first.attempt;
        });
      for (const { sha, name } of snapshots.slice(5)) {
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
      comparison: env.COMPARISON ?? "",
      commit,
    }),
  );

  return "published";
}

/** Publish, and on any failure explain it in the Summary without changing the comparison result. */
export function publishOrExplain(options: PublicationOptions) {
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
      console.error("::warning::Could not write the failure Summary:", summaryError);
    }

    throw error;
  }
}

if (import.meta.main) {
  const [evidence, review, canonical] = process.argv.slice(2);
  assert(evidence && review && canonical, "Usage: publish.ts <evidence> <review output> <baseline directory>");
  publishOrExplain({
    env: process.env as unknown as PublicationEnvironment,
    evidence,
    review: resolve(review),
    canonical,
    appendSummary: (text) => appendFileSync(process.env["GITHUB_STEP_SUMMARY"]!, text),
  });
}
