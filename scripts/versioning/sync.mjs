import { readFileSync } from "node:fs";

export function selectPullRequest(run, pulls, repository, defaultBranch) {
  if (
    run.event !== "pull_request" ||
    run.head_repository?.full_name !== repository ||
    !["success", "failure"].includes(run.conclusion) ||
    !/^[0-9a-f]{40}$/.test(run.head_sha) ||
    !run.head_branch ||
    run.head_branch === defaultBranch
  ) {
    return null;
  }

  const candidates = pulls.filter(
    (pr) =>
      pr.state === "open" &&
      pr.head.repo?.full_name === repository &&
      pr.base.repo?.full_name === repository &&
      pr.head.ref === run.head_branch &&
      pr.head.sha === run.head_sha,
  );
  if (candidates.length > 1) throw new Error("Multiple open pull requests share the same head; synchronize manually");
  return candidates[0] ?? null;
}

export function assertCurrentPullRequest(pr, expected, repository, defaultBranch) {
  if (
    pr.state !== "open" ||
    pr.head.repo?.full_name !== repository ||
    pr.base.repo?.full_name !== repository ||
    pr.head.ref === defaultBranch ||
    pr.head.ref !== expected.headRef ||
    pr.base.ref !== expected.baseRef ||
    pr.head.sha !== expected.head ||
    pr.base.sha !== expected.base
  ) {
    throw new Error("PR changed during version calculation; recalculate on the latest revision");
  }
}

async function findLivePullRequest(github, context) {
  const run = context.payload.workflow_run;
  const repository = context.payload.repository;
  const pulls = await github.paginate(github.rest.pulls.list, {
    ...context.repo,
    state: "open",
    head: context.repo.owner + ":" + run.head_branch,
    per_page: 100,
  });
  return selectPullRequest(run, pulls, repository.full_name, repository.default_branch);
}

export async function resolvePullRequest({ github, context, core }) {
  const pr = await findLivePullRequest(github, context);
  if (!pr) {
    core.info("No eligible open PR at this revision");
    return;
  }
  core.setOutput("number", pr.number);
  core.setOutput("base", pr.base.sha);
  core.setOutput("base_ref", pr.base.ref);
  core.setOutput("head", pr.head.sha);
  core.setOutput("head_ref", pr.head.ref);
}

export async function commitVersionPlan({ github, context, core }, env = process.env) {
  const plan = JSON.parse(readFileSync(env.RUNNER_TEMP + "/version-plan.json"));
  const pr = (
    await github.rest.pulls.get({
      ...context.repo,
      pull_number: Number(env.PR_NUMBER),
    })
  ).data;
  const repository = context.payload.repository;
  assertCurrentPullRequest(
    pr,
    {
      base: plan.base,
      head: plan.head,
      baseRef: plan.baseRef,
      headRef: env.HEAD_REF,
    },
    repository.full_name,
    repository.default_branch,
  );
  const selected = await findLivePullRequest(github, context);
  if (selected?.number !== pr.number || selected.base.sha !== plan.base || selected.base.ref !== plan.baseRef) {
    throw new Error("PR changed during version calculation; recalculate on the latest revision");
  }
  const base = (await github.rest.git.getRef({ ...context.repo, ref: "heads/" + pr.base.ref })).data;
  if (base.object.sha !== plan.base) throw new Error("Base advanced during version calculation");
  const result = await github.graphql(
    "mutation($input: CreateCommitOnBranchInput!) { createCommitOnBranch(input: $input) { commit { oid } } }",
    {
      input: {
        branch: { repositoryNameWithOwner: pr.head.repo.full_name, branchName: pr.head.ref },
        expectedHeadOid: plan.head,
        message: { headline: "chore(version): synchronize application version" },
        fileChanges: {
          additions: plan.changes.map(({ path, content }) => ({
            path,
            contents: Buffer.from(content, "utf8").toString("base64"),
          })),
        },
      },
    },
  );
  const commit = result.createCommitOnBranch.commit.oid;
  core.info("Synchronized version at " + commit);
  await core.summary
    .addRaw("Version synchronized. Approve the new PR workflow runs before merging.")
    .addLink("Open pull request", pr.html_url)
    .write();
}
