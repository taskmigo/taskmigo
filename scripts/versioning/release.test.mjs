import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import {
  ensureRelease,
  ensureTag,
  isMergedPullRequest,
  missingChecks,
  missingReleaseChecks,
  centralReleaseJobs,
  releaseTag,
  qualifyRelease,
  requiredWorkflows,
} from "./release.mjs";

test("release requires the exact successful push runs and merged next PR", () => {
  const sha = "a".repeat(40);
  const runs = requiredWorkflows.map((name) => ({
    name,
    head_sha: sha,
    event: "push",
    head_branch: "next",
    status: "completed",
    conclusion: "success",
    run_number: 1,
    run_attempt: 1,
  }));
  assert.deepEqual(missingChecks(runs, sha), []);
  assert.equal(missingChecks(runs, "b".repeat(40)).length, requiredWorkflows.length);
  assert.deepEqual(missingChecks([...runs, { ...runs[0], run_attempt: 2, conclusion: "failure" }], sha), [
    runs[0].name,
  ]);
  assert.deepEqual(
    missingChecks(
      runs.filter((run) => run.name !== "Server"),
      sha,
    ),
    ["Server"],
  );
  const pr = {
    merged_at: "2026-01-01",
    merge_commit_sha: sha,
    base: { ref: "next", repo: { full_name: "taskmigo/taskmigo" } },
  };
  assert.equal(isMergedPullRequest(pr, sha, "taskmigo/taskmigo"), true);
  assert.equal(isMergedPullRequest({ ...pr, merged_at: null }, sha, "taskmigo/taskmigo"), false);
  assert.equal(isMergedPullRequest({ ...pr, base: { ...pr.base, ref: "feature" } }, sha, "taskmigo/taskmigo"), false);
});

test("snapshot release and separately approved stable transition", () => {
  assert.deepEqual(releaseTag("0.1.1-SNAPSHOT", "0.1.0-SNAPSHOT"), { tag: "v0.1.1-SNAPSHOT", prerelease: true });
  assert.throws(() => releaseTag("1.0.0", "0.9.0-SNAPSHOT"), /First stable/);
  assert.deepEqual(releaseTag("1.0.1", "1.0.0"), { tag: "v1.0.1", prerelease: false });
});

test("tag creation, retry, and collision never move a tag", async () => {
  const repo = { owner: "test", repo: "fixture" };
  let object;
  let creates = 0;
  const git = {
    async getRef() {
      if (!object) throw Object.assign(new Error("Not found"), { status: 404 });
      return { data: { object } };
    },
    async createRef({ sha }) {
      creates++;
      object = { type: "commit", sha };
      return { data: { object } };
    },
  };
  await ensureTag(git, repo, "v0.1.1-SNAPSHOT", "first");
  await ensureTag(git, repo, "v0.1.1-SNAPSHOT", "first");
  await assert.rejects(ensureTag(git, repo, "v0.1.1-SNAPSHOT", "other"), /different commit/);
  assert.equal(creates, 1);
});

test("release retries recover a missing release and refuse metadata or notes drift", () => {
  const scratch = mkdtempSync(join(tmpdir(), "taskmigo-release-notes-"));
  const notesFile = join(scratch, "CHANGELOG.md");
  const body = "## v0.1.1-SNAPSHOT\n\n- Correct ticket sorting.\n";
  writeFileSync(notesFile, body);
  let release;
  const creates = [];
  const tag = "v0.1.1-SNAPSHOT";
  const gh = (...args) => {
    if (args[1] === "view") {
      if (!release) throw new Error("Not found");
      return JSON.stringify(release);
    }
    creates.push(args);
    release = { tagName: tag, isDraft: false, isPrerelease: args.includes("--prerelease"), body: body.trimEnd() };
    return "";
  };
  try {
    ensureRelease(tag, true, notesFile, gh);
    ensureRelease(tag, true, notesFile, gh);
    assert.equal(creates.length, 1);
    assert.ok(creates[0].includes("--verify-tag"));
    assert.equal(creates[0][creates[0].indexOf("--notes-file") + 1], notesFile);
    assert.ok(creates[0].includes("--latest=false"));
    assert.throws(() => ensureRelease(tag, false, notesFile, gh), /metadata differs/);
    release.body = "Manually altered release notes";
    assert.throws(() => ensureRelease(tag, true, notesFile, gh), /notes differ/);
    assert.equal(creates.length, 1);
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
});

test("release qualification adapter exposes outputs only after exact merged revision checks", async () => {
  const sha = "a".repeat(40);
  const parent = "b".repeat(40);
  const repository = "taskmigo/taskmigo";
  const merged = {
    number: 369,
    head: { sha: "c".repeat(40), ref: "release/v0.1.1-SNAPSHOT", repo: { full_name: repository } },
    merged_at: "2026-12-06T00:00:00Z",
    merge_commit_sha: sha,
    base: { ref: "next", repo: { full_name: repository } },
  };
  const context = { repo: { owner: "taskmigo", repo: "taskmigo" }, payload: { repository: { full_name: repository } } };
  const outputs = {};
  const core = { info() {}, setOutput: (key, value) => (outputs[key] = value) };
  const listPrs = () => {};
  const listRuns = () => {};
  let prs = [];
  let runs = [];
  const github = {
    paginate: async (method) => (method === listPrs ? prs : runs),
    rest: {
      pulls: { get: async () => ({ data: merged }) },
      repos: {
        listPullRequestsAssociatedWithCommit: listPrs,
        compareCommitsWithBasehead: async () => ({ data: { merge_base_commit: { sha } } }),
        getCommit: async () => ({ data: { parents: [{ sha: parent }, { sha: merged.head.sha }] } }),
        getContent: async ({ ref }) => ({
          data: { content: Buffer.from(ref === sha ? "0.1.1-SNAPSHOT\n" : "0.1.0-SNAPSHOT\n").toString("base64") },
        }),
      },
      actions: { listWorkflowRunsForRepo: listRuns },
    },
  };
  const adapters = { github, context, core };
  await qualifyRelease(adapters, sha);
  assert.deepEqual(outputs, {});
  prs = [merged];
  const originalRef = merged.head.ref;
  merged.head.ref = "feature/tickets";
  await qualifyRelease(adapters, sha);
  assert.deepEqual(outputs, {});
  merged.head.ref = originalRef;
  await qualifyRelease(adapters, sha);
  assert.deepEqual(outputs, {});
  runs = requiredWorkflows.map((name) => ({
    name,
    head_sha: sha,
    event: "push",
    head_branch: "next",
    status: "completed",
    conclusion: "success",
    run_number: 1,
    run_attempt: 1,
  }));
  prs = [merged, { ...merged, number: 370 }];
  await assert.rejects(qualifyRelease(adapters, sha), /Multiple merged/);
  assert.deepEqual(outputs, {});
  prs = [merged];
  await qualifyRelease(adapters, sha);
  assert.deepEqual(outputs, {
    sha,
    tag: "v0.1.1-SNAPSHOT",
    prerelease: "true",
    base: parent,
    pr_head: merged.head.sha,
    head_ref: merged.head.ref,
  });
});

test("central CI release evidence requires every original job on the exact push run", async () => {
  const sha = "a".repeat(40);
  const run = {
    id: 123,
    name: "CI",
    path: ".github/workflows/ci.yaml",
    head_sha: sha,
    event: "push",
    head_branch: "next",
    status: "completed",
    conclusion: "success",
    run_number: 1,
    run_attempt: 1,
  };
  const jobs = centralReleaseJobs.map((name) => ({ name, status: "completed", conclusion: "success" }));
  let results = jobs;
  const github = {
    rest: { actions: { listJobsForWorkflowRun() {} } },
    paginate: async (_method, args) => {
      assert.equal(args.run_id, 123);
      assert.equal(args.filter, "latest");
      return results;
    },
  };
  const repo = { owner: "taskmigo", repo: "taskmigo" };
  assert.deepEqual(await missingReleaseChecks(github, repo, [run], sha), []);
  results = jobs.filter((job) => job.name !== "Server / Build and test");
  assert.deepEqual(await missingReleaseChecks(github, repo, [run], sha), ["Server / Build and test"]);
  results = jobs.map((job) => (job.name === "Version / Verify version" ? { ...job, conclusion: "skipped" } : job));
  assert.deepEqual(await missingReleaseChecks(github, repo, [run], sha), ["Version / Verify version"]);
  results = [...jobs, { name: "UI Visual / Capture and compare", status: "completed", conclusion: "failure" }];
  assert.deepEqual(await missingReleaseChecks(github, repo, [{ ...run, conclusion: "failure" }], sha), []);
  assert.deepEqual(
    await missingReleaseChecks(github, repo, [run, { ...run, run_attempt: 2, status: "in_progress" }], sha),
    ["CI completion"],
  );
  assert.equal(
    (await missingReleaseChecks(github, repo, [{ ...run, head_sha: "b".repeat(40) }], sha)).length,
    requiredWorkflows.length,
  );
});

test("routed CI release evidence requires a complete, unambiguous verification namespace", async () => {
  const sha = "a".repeat(40);
  const run = {
    id: 123,
    name: "CI",
    path: ".github/workflows/ci.yaml",
    head_sha: sha,
    event: "push",
    head_branch: "next",
    status: "completed",
    conclusion: "success",
    run_number: 1,
    run_attempt: 1,
  };
  const jobs = centralReleaseJobs.map((name) => ({
    name: "Verification / " + name,
    status: "completed",
    conclusion: "success",
  }));
  let results = jobs;
  const github = {
    rest: { actions: { listJobsForWorkflowRun() {} } },
    paginate: async () => results,
  };
  const repo = { owner: "taskmigo", repo: "taskmigo" };
  const required = () => missingReleaseChecks(github, repo, [run], sha);
  assert.deepEqual(await required(), []);
  results = jobs.filter((job) => job.name !== "Verification / Server / Build and test");
  assert.deepEqual(await required(), ["Verification / Server / Build and test"]);
  results = jobs.map((job) => (job.name === "Verification / Change impact" ? { ...job, conclusion: "skipped" } : job));
  assert.deepEqual(await required(), ["Verification / Change impact"]);
  results = [...jobs, { name: "Change impact", status: "completed", conclusion: "success" }];
  assert.deepEqual(await required(), ["CI job namespace"]);
  results = [...jobs, jobs[0]];
  assert.deepEqual(await required(), ["Verification / Change impact"]);
  results = [{ name: "Verification", status: "completed", conclusion: "skipped" }];
  assert.equal((await required()).length, centralReleaseJobs.length);
});
