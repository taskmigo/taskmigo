import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export const requiredWorkflows = [
  "Policy",
  "Authorization performance",
  "Client",
  "Dockerfiles",
  "Formatting",
  "Kubernetes Integration",
  "Markdown",
  "Mise toolchain",
  "Qodana",
  "Server",
  "Version",
  "YAML",
];

export function missingChecks(runs, sha) {
  return requiredWorkflows.filter((name) => {
    const latest = runs
      .filter((run) => run.name === name && run.head_sha === sha && run.event === "push" && run.head_branch === "next")
      .sort((a, b) => b.run_number - a.run_number || b.run_attempt - a.run_attempt)[0];
    return latest?.status !== "completed" || latest.conclusion !== "success";
  });
}

// Release checks retain the original twelve verification requirements. Visual
// review is part of CI but is not a release prerequisite under the existing policy.
export const centralReleaseJobs = [
  "Change impact",
  "Policy / Check",
  "Authorization performance / JMH language performance",
  "Client / Verify client",
  "Dockerfiles / Lint",
  "Formatting / Check",
  "Kubernetes Integration / Sandbox (1 pod)",
  "Kubernetes Integration / Production (2 pods)",
  "Markdown / Check",
  "Mise toolchain / Verify toolchain locks",
  "Qodana / Analyze",
  "Server / Build and test",
  "Version / Verify version",
  "YAML / Check",
];

export async function missingReleaseChecks(github, repo, runs, sha) {
  const central = runs
    .filter(
      (run) =>
        run.name === "CI" &&
        run.path === ".github/workflows/ci.yaml" &&
        run.head_sha === sha &&
        run.event === "push" &&
        run.head_branch === "next",
    )
    .sort((a, b) => b.run_number - a.run_number || b.run_attempt - a.run_attempt)[0];
  // Historical recovery for revisions verified before the CI transition.
  if (!central) return missingChecks(runs, sha);
  if (central.status !== "completed" || !["success", "failure"].includes(central.conclusion)) return ["CI completion"];
  const jobs = await github.paginate(github.rest.actions.listJobsForWorkflowRun, {
    ...repo,
    run_id: central.id,
    filter: "latest",
    per_page: 100,
  });
  // Reusable workflows namespace their job names by the static caller name.
  // Keep historical push runs recoverable, but never combine two layouts.
  const routed = jobs.some((job) => job.name === "Verification" || job.name.startsWith("Verification / "));
  if (routed && jobs.some((job) => centralReleaseJobs.includes(job.name))) return ["CI job namespace"];
  const required = routed ? centralReleaseJobs.map((name) => "Verification / " + name) : centralReleaseJobs;
  return required.filter((name) => {
    const matches = jobs.filter((job) => job.name === name);
    return matches.length !== 1 || matches[0].status !== "completed" || matches[0].conclusion !== "success";
  });
}

export function isMergedPullRequest(pr, sha, repository) {
  return Boolean(
    pr.merged_at && pr.merge_commit_sha === sha && pr.base?.ref === "next" && pr.base?.repo?.full_name === repository,
  );
}

export function releaseTag(version, previousVersion) {
  if (!/^\d+\.\d+\.\d+(-SNAPSHOT)?$/.test(version)) throw new Error("Invalid release version");
  const prerelease = version.endsWith("-SNAPSHOT");
  if (!prerelease && (!previousVersion || previousVersion.endsWith("-SNAPSHOT"))) {
    throw new Error("First stable release requires a separately approved release procedure");
  }
  return { tag: "v" + version, prerelease };
}

export async function ensureTag(git, repo, tag, sha) {
  let ref;
  try {
    ref = (await git.getRef({ ...repo, ref: "tags/" + tag })).data;
  } catch (error) {
    if (error.status !== 404) throw error;
    ref = (await git.createRef({ ...repo, ref: "refs/tags/" + tag, sha })).data;
  }
  let object = ref.object;
  while (object.type === "tag") {
    object = (await git.getTag({ ...repo, tag_sha: object.sha })).data.object;
  }
  if (object.type !== "commit" || object.sha !== sha) {
    throw new Error("Existing release tag points to a different commit");
  }
}

export function ensureRelease(
  tag,
  prerelease,
  notesFile,
  gh = (...args) => execFileSync("gh", args, { encoding: "utf8" }),
) {
  const normalizeNotes = (notes) => notes.replace(/\r\n/g, "\n").trimEnd();
  const expectedNotes = normalizeNotes(readFileSync(notesFile, "utf8"));
  function view() {
    return JSON.parse(gh("release", "view", tag, "--json", "tagName,isDraft,isPrerelease,body"));
  }

  let release;
  try {
    release = view();
  } catch {
    const args = ["release", "create", tag, "--verify-tag", "--title", tag, "--notes-file", notesFile];
    if (prerelease) args.push("--prerelease", "--latest=false");
    gh(...args);
    release = view();
  }
  if (release.tagName !== tag || release.isDraft || release.isPrerelease !== prerelease) {
    throw new Error("Existing release metadata differs from the intended release");
  }
  if (typeof release.body !== "string" || normalizeNotes(release.body) !== expectedNotes) {
    throw new Error("Existing release notes differ from the intended changelog; refusing to overwrite");
  }
}

export async function qualifyRelease({ github, context, core }, sha) {
  if (!/^[a-f0-9]{40}$/.test(sha)) throw new Error("Expected a full commit SHA");
  const prs = await github.paginate(github.rest.repos.listPullRequestsAssociatedWithCommit, {
    ...context.repo,
    commit_sha: sha,
    per_page: 100,
  });
  const matches = prs.filter((pr) => isMergedPullRequest(pr, sha, context.payload.repository.full_name));
  if (matches.length > 1) throw new Error("Multiple merged pull requests match the release revision");
  const associated = matches[0];
  if (!associated) {
    core.info("Not an exact merged next PR revision");
    return;
  }
  const merged = (await github.rest.pulls.get({ ...context.repo, pull_number: associated.number })).data;
  if (!isMergedPullRequest(merged, sha, context.payload.repository.full_name)) throw new Error("Merged PR changed");
  if (!/^release\/v\d+\.\d+\.\d+(-SNAPSHOT)?$/.test(merged.head?.ref ?? "")) {
    core.info("Ordinary integration; no release requested");
    return;
  }
  if (merged.head.repo?.full_name !== context.payload.repository.full_name) {
    throw new Error("Release PR must originate in this repository");
  }
  const comparison = (
    await github.rest.repos.compareCommitsWithBasehead({
      ...context.repo,
      basehead: sha + "...next",
      per_page: 1,
    })
  ).data;
  if (comparison.merge_base_commit.sha !== sha) throw new Error("Revision is no longer on next");
  const runs = await github.paginate(github.rest.actions.listWorkflowRunsForRepo, {
    ...context.repo,
    head_sha: sha,
    event: "push",
    branch: "next",
    per_page: 100,
  });
  const missing = await missingReleaseChecks(github, context.repo, runs, sha);
  if (missing.length) {
    core.info("Awaiting successful exact-revision checks: " + missing.join(", "));
    return;
  }
  async function versionAt(ref) {
    try {
      const file = (await github.rest.repos.getContent({ ...context.repo, path: "VERSION", ref })).data;
      return Buffer.from(file.content, "base64").toString("utf8").trim();
    } catch (error) {
      if (error.status === 404) return null;
      throw error;
    }
  }
  const version = await versionAt(sha);
  const commit = (await github.rest.repos.getCommit({ ...context.repo, ref: sha })).data;
  if (commit.parents.length !== 2 || commit.parents[1].sha !== merged.head.sha) {
    throw new Error("Expected the exact two-parent Release PR merge");
  }
  const previous = await versionAt(commit.parents[0].sha);
  const { tag, prerelease } = releaseTag(version, previous);
  if (version === previous || merged.head.ref !== "release/" + tag) {
    throw new Error("Release PR must introduce its declared version");
  }
  if (!/^[0-9a-f]{40}$/.test(merged.head?.sha ?? "")) throw new Error("Expected the original immutable PR head");
  core.setOutput("sha", sha);
  core.setOutput("tag", tag);
  core.setOutput("prerelease", String(prerelease));
  core.setOutput("base", commit.parents[0].sha);
  core.setOutput("pr_head", merged.head.sha);
  core.setOutput("head_ref", merged.head.ref);
}

export function publishReleaseNotes(env = process.env) {
  const notesFile = join(env.RUNNER_TEMP, "CHANGELOG.md");
  writeFileSync(notesFile, Buffer.from(env.RELEASE_NOTES, "base64"));
  ensureRelease(env.RELEASE_TAG, env.PRERELEASE === "true", notesFile);
}
