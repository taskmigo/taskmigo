import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { assertCurrentPullRequest, commitVersionPlan, resolvePullRequest, selectPullRequest } from "./sync.mjs";

const repository = "taskmigo/taskmigo";
const head = "a".repeat(40);
const base = "b".repeat(40);
const run = {
  event: "pull_request",
  conclusion: "failure",
  head_repository: { full_name: repository },
  head_branch: "feature",
  head_sha: head,
};
const pr = {
  number: 369,
  state: "open",
  head: { repo: { full_name: repository }, ref: "feature", sha: head },
  base: { repo: { full_name: repository }, ref: "next", sha: base },
};

test("synchronization resolves only a live same-repository PR at the exact run head", () => {
  assert.equal(selectPullRequest(run, [pr], repository, "next"), pr);
  assert.equal(selectPullRequest({ ...run, conclusion: "success" }, [pr], repository, "next"), pr);
  assert.equal(selectPullRequest({ ...run, event: "push" }, [pr], repository, "next"), null);
  assert.equal(selectPullRequest({ ...run, conclusion: "cancelled" }, [pr], repository, "next"), null);
  assert.equal(selectPullRequest({ ...run, head_branch: "next" }, [pr], repository, "next"), null);
  assert.equal(
    selectPullRequest({ ...run, head_repository: { full_name: "fork/taskmigo" } }, [pr], repository, "next"),
    null,
  );
  assert.equal(selectPullRequest(run, [{ ...pr, state: "closed" }], repository, "next"), null);
  assert.equal(selectPullRequest(run, [{ ...pr, head: { ...pr.head, sha: base } }], repository, "next"), null);
  assert.throws(() => selectPullRequest(run, [pr, { ...pr, number: 370 }], repository, "next"), /Multiple open/);
});

test("the write boundary rejects changes to either ref, SHA, repository or PR state", () => {
  const expected = { head, base, headRef: "feature", baseRef: "next" };
  const verify = (candidate) => assertCurrentPullRequest(candidate, expected, repository, "next");
  assert.doesNotThrow(() => verify(pr));
  assert.throws(() => verify({ ...pr, head: { ...pr.head, sha: base } }), /PR changed/);
  assert.throws(() => verify({ ...pr, base: { ...pr.base, sha: head } }), /PR changed/);
  assert.throws(() => verify({ ...pr, base: { ...pr.base, ref: "other" } }), /PR changed/);
  assert.throws(() => verify({ ...pr, head: { ...pr.head, repo: { full_name: "fork/taskmigo" } } }), /PR changed/);
  assert.throws(() => verify({ ...pr, state: "closed" }), /PR changed/);
});

test("GitHub adapter resolves exact PR and commits only the leased synchronization plan", async () => {
  const scratch = mkdtempSync(join(tmpdir(), "taskmigo-sync-adapter-"));
  const outputs = {};
  const mutations = [];
  const core = {
    setOutput: (name, value) => (outputs[name] = value),
    info() {},
    summary: {
      addRaw() {
        return this;
      },
      addLink() {
        return this;
      },
      async write() {},
    },
  };
  const context = {
    repo: { owner: "taskmigo", repo: "taskmigo" },
    payload: { workflow_run: run, repository: { full_name: repository, default_branch: "next" } },
  };
  let currentBase = base;
  let candidates = [pr];
  const github = {
    paginate: async () => candidates,
    rest: {
      pulls: {
        list() {},
        get: async () => ({ data: { ...pr, html_url: "https://github.com/taskmigo/taskmigo/pull/369" } }),
      },
      git: { getRef: async () => ({ data: { object: { sha: currentBase } } }) },
    },
    graphql: async (_query, variables) => {
      mutations.push(variables.input);
      return { createCommitOnBranch: { commit: { oid: "c".repeat(40) } } };
    },
  };
  const adapters = { github, context, core };
  const env = { RUNNER_TEMP: scratch, PR_NUMBER: "369", HEAD_REF: "feature" };
  try {
    await resolvePullRequest(adapters);
    assert.deepEqual(outputs, { number: 369, base, base_ref: "next", head, head_ref: "feature" });
    const plan = { base, head, baseRef: "next", changes: [{ path: "VERSION", content: "0.1.1-SNAPSHOT\n" }] };
    writeFileSync(join(scratch, "version-plan.json"), JSON.stringify(plan));
    currentBase = head;
    await assert.rejects(commitVersionPlan(adapters, env), /Base advanced/);
    assert.equal(mutations.length, 0);
    currentBase = base;
    candidates = [pr, { ...pr, number: 370 }];
    await assert.rejects(commitVersionPlan(adapters, env), /Multiple open/);
    assert.equal(mutations.length, 0);
    candidates = [pr];
    await commitVersionPlan(adapters, env);
    assert.equal(mutations.length, 1);
    assert.equal(mutations[0].expectedHeadOid, head);
    assert.equal(mutations[0].branch.branchName, "feature");
    assert.deepEqual(mutations[0].fileChanges.additions, [
      { path: "VERSION", contents: Buffer.from("0.1.1-SNAPSHOT\n").toString("base64") },
    ]);
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
});
