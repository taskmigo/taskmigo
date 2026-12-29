import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

function workflowScript(file: string, step: string) {
  const source = readFileSync(new URL("../../.github/workflows/" + file, import.meta.url), "utf8");
  const script = source
    .split("      - name: " + step + "\n")[1]
    ?.split("        run: |\n")[1]
    ?.split("\n      - name: ")[0];
  assert(script, "No script in the step " + step);
  return script
    .split("\n")
    .map((line) => line.slice(10))
    .join("\n");
}

const cleanup = workflowScript("cleanup.yaml", "Remove closed and expired screenshot-only review branches");

interface Fixture {
  execute: (script: string, overrides?: Record<string, string>, expectedStatus?: number) => void;
  git: (...args: string[]) => string;
  remote: string;
  ref: string;
  refs: () => string;
  tip: (name?: string) => string;
  seed: (name: string, parent?: string) => string;
}

function fixture(run: (repository: Fixture) => void) {
  const root = mkdtempSync(join(tmpdir(), "visual-lifecycle-"));
  try {
    const remote = join(root, "remote.git");
    const bin = join(root, "bin");
    mkdirSync(bin);
    const git: Fixture["git"] = (...args) => {
      const result = spawnSync("git", args, { encoding: "utf8" });
      assert.equal(result.status, 0, result.stderr);
      return result.stdout.trim();
    };
    git("init", "--bare", "--quiet", remote);
    writeFileSync(
      join(bin, "gh"),
      '#!/bin/bash\nif [[ "$1" == auth ]]; then exit 0; fi\nif [[ "$2" == graphql ]]; then printf "%s\\n" "$INVENTORY"; elif [[ "$*" == *head.sha* ]]; then printf "%s\\t%s\\n" "$PR_STATE" "$LIVE_SHA"; else printf "%s\\n" "${PR_STATE_AFTER_PUSH:-$PR_STATE}"; fi\n',
      { mode: 0o755 },
    );
    let counter = 0;
    const source = "a".repeat(40);
    const execute: Fixture["execute"] = (script, overrides = {}, expectedStatus = 0) => {
      const temp = join(root, String(++counter));
      mkdirSync(temp);
      const result = spawnSync("bash", ["-c", script], {
        encoding: "utf8",
        env: {
          ...process.env,
          PATH: bin + ":" + process.env["PATH"],
          GIT_CONFIG_COUNT: "1",
          GIT_CONFIG_KEY_0: "url." + remote + ".insteadOf",
          GIT_CONFIG_VALUE_0: "https://github.com/taskmigo/taskmigo.git",
          GITHUB_REPOSITORY: "taskmigo/taskmigo",
          GH_REPO: "taskmigo/taskmigo",
          GITHUB_RUN_ID: "100",
          GITHUB_RUN_ATTEMPT: String(counter),
          GITHUB_STEP_SUMMARY: join(temp, "summary"),
          RUNNER_TEMP: temp,
          ARTIFACT_ID: "1",
          PR_STATE: "open",
          SOURCE_SHA: source,
          LIVE_SHA: source,
          ...overrides,
        },
      });
      assert.equal(result.status, expectedStatus, result.stdout + result.stderr);
    };
    const ref = "refs/heads/visual-review/pr-42";
    // Publication itself is covered by publish.test.ts; here we only seed review refs.
    const seed: Fixture["seed"] = (name, parent) => {
      const tree = spawnSync("git", ["--git-dir", remote, "mktree"], { encoding: "utf8", input: "" }).stdout.trim();
      const commit = spawnSync(
        "git",
        ["--git-dir", remote, "commit-tree", tree, ...(parent ? ["-p", parent] : []), "-m", "seed"],
        {
          encoding: "utf8",
          env: {
            ...process.env,
            GIT_AUTHOR_NAME: "t",
            GIT_AUTHOR_EMAIL: "t@t",
            GIT_COMMITTER_NAME: "t",
            GIT_COMMITTER_EMAIL: "t@t",
          },
        },
      ).stdout.trim();
      git("--git-dir", remote, "update-ref", name, commit);
      return commit;
    };
    const refs = () => git("--git-dir", remote, "for-each-ref", "--format=%(refname)");
    const tip = (name = ref) => git("--git-dir", remote, "rev-parse", name);
    run({ execute, git, remote, ref, refs, tip, seed });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

test("closed-PR cleanup removes only closed review refs and tolerates an already removed ref", () => {
  fixture(({ execute, ref, refs, tip, seed }) => {
    const first = seed(ref);
    const second = seed(ref, first);
    const inventory = "visual-review/pr-42\t" + second + "\t2000-01-01T00:00:00Z";
    execute(cleanup, { PR_STATE: "open", INVENTORY: inventory });
    assert.equal(tip(), second);
    execute(cleanup, { PR_STATE: "closed", INVENTORY: inventory });
    assert.equal(refs(), "");
    execute(cleanup, { PR_STATE: "closed", INVENTORY: "" });
  });
});

test("scheduled cleanup preserves active refs, expires legacy refs and rejects stale leases", () => {
  fixture(({ execute, git, remote, ref, refs, tip, seed }) => {
    const first = seed(ref);
    const second = seed(ref, first);
    const legacy = "refs/heads/visual-review/100-1";
    git("--git-dir", remote, "update-ref", legacy, first);
    const old = "2000-01-01T00:00:00Z";
    const inventory = (sha: string) =>
      "visual-review/pr-42\t" + sha + "\t" + old + "\nvisual-review/100-1\t" + first + "\t" + old;
    execute(cleanup, { INVENTORY: inventory(second) });
    assert.equal(refs(), ref);
    git("--git-dir", remote, "update-ref", legacy, first);
    execute(cleanup, { PR_STATE: "closed", INVENTORY: inventory(first) }, 1);
    assert.equal(refs(), ref);
    assert.equal(tip(), second);
    execute(cleanup, { PR_STATE: "closed", INVENTORY: inventory(second).split("\n")[0]! });
    assert.equal(refs(), "");
  });
});

test("successful visual verification skips branch publication but retains artifact upload", () => {
  const source = readFileSync(new URL("../../.github/workflows/ui-visual.yaml", import.meta.url), "utf8");
  const job = source.split("  publish-review:\n")[1] ?? "";
  assert.match(job, /needs\.visual\.result != 'success'/);
  assert.match(source.split("  publish-review:\n")[0] ?? "", /name: Upload visual review evidence/);
});

test("the publication step runs the script with the evidence, output and baseline paths and the job env it reads", () => {
  const source = readFileSync(new URL("../../.github/workflows/ui-visual.yaml", import.meta.url), "utf8");
  const job = source.split("  publish-review:\n")[1] ?? "";
  assert.match(
    job,
    /run: node visual\/review\/publish\.ts "\$RUNNER_TEMP\/visual-evidence" "\$RUNNER_TEMP\/visual-publication" docs\/design/,
  );
  const script = readFileSync(new URL("./publish.ts", import.meta.url), "utf8");
  const read = new Set([...script.matchAll(/env\.([A-Z_]+)/g)].map(([, name = ""]) => name));
  const provided = new Set(["GITHUB_REPOSITORY", "GITHUB_RUN_ID", "GITHUB_RUN_ATTEMPT", "GITHUB_STEP_SUMMARY"]);
  for (const name of read) {
    assert.ok(provided.has(name) || new RegExp("      " + name + ":").test(job), name + " is read but not set");
  }
});

test("scheduled cleanup retains five newest snapshots per open PR", () => {
  fixture(({ execute, refs, seed }) => {
    const inventory: string[] = [];
    const expected: string[] = [];
    for (const pr of [42, 43]) {
      for (let run = 100; run <= 106; run++) {
        const name = "visual-review/pr-" + pr + "-" + run + "-1";
        const sha = seed("refs/heads/" + name);
        inventory.push(name + "\t" + sha + "\t2000-01-01T00:00:00Z");
        if (run >= 102) expected.push("refs/heads/" + name);
      }
    }
    execute(cleanup, { INVENTORY: inventory.join("\n") });
    assert.deepEqual(refs().split("\n"), expected);
    execute(cleanup, { PR_STATE: "closed", INVENTORY: inventory.slice(2, 7).join("\n") });
    assert.deepEqual(refs().split("\n"), expected.slice(5));
  });
});
