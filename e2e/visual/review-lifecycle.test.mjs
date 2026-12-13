import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

function workflowScript(file, step) {
  const source = readFileSync(new URL("../../.github/workflows/" + file, import.meta.url), "utf8");
  const block = source.split("      - name: " + step + "\n")[1];
  assert.ok(block);
  return block
    .split("        run: |\n")[1]
    .split("\n      - name: ")[0]
    .split("\n")
    .map((line) => line.slice(10))
    .join("\n");
}

const publish = workflowScript("ui-visual.yaml", "Publish visual review pages and summary");
const cleanup = workflowScript(
  "visual-review-cleanup.yaml",
  "Remove closed and expired screenshot-only review branches",
);

function fixture(run) {
  const root = mkdtempSync(join(tmpdir(), "visual-lifecycle-"));
  try {
    const remote = join(root, "remote.git");
    const bin = join(root, "bin");
    mkdirSync(bin);
    const git = (...args) => {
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
    writeFileSync(
      join(bin, "node"),
      '#!/bin/bash\nset -e\nif [[ "$2" == prepare ]]; then mkdir -p "$4/reviews"; printf "%s\\n" "$GITHUB_RUN_ATTEMPT" > "$4/README.md"; cp "$4/README.md" "$4/reviews/screen.md"; else printf "%s\\n" "$4"; fi\n',
      { mode: 0o755 },
    );
    let counter = 0;
    const source = "a".repeat(40);
    const execute = (script, overrides = {}, expectedStatus = 0) => {
      const temp = join(root, String(++counter));
      mkdirSync(temp);
      const result = spawnSync("bash", ["-c", script], {
        encoding: "utf8",
        env: {
          ...process.env,
          PATH: bin + ":" + process.env.PATH,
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
          PR_NUMBER: "42",
          PR_STATE: "open",
          SOURCE_SHA: source,
          LIVE_SHA: source,
          ...overrides,
        },
      });
      assert.equal(result.status, expectedStatus, result.stdout + result.stderr);
    };
    const ref = "refs/heads/visual-review/pr-42";
    const refs = () => git("--git-dir", remote, "for-each-ref", "--format=%(refname)");
    const tip = (name = ref) => git("--git-dir", remote, "rev-parse", name);
    run({ execute, git, remote, ref, refs, tip });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

test("reuses a PR ref, retains immutable reports and skips stale or closed publication", () => {
  fixture(({ execute, git, remote, ref, refs, tip }) => {
    execute(publish);
    const first = tip();
    execute(publish);
    const second = tip();
    assert.notEqual(first, second);
    assert.equal(refs(), ref);
    assert.equal(git("--git-dir", remote, "rev-parse", second + "^"), first);
    assert.equal(git("--git-dir", remote, "show", first + ":README.md"), "1");
    execute(publish, { LIVE_SHA: "b".repeat(40) });
    execute(publish, { PR_STATE: "closed" });
    assert.equal(tip(), second);
    execute(cleanup, { PR_STATE: "open" });
    assert.equal(tip(), second);
    execute(cleanup, { PR_STATE: "closed" });
    assert.equal(refs(), "");
    execute(cleanup, { PR_STATE: "closed" });
    execute(publish, { PR_STATE_AFTER_PUSH: "closed" });
    assert.equal(refs(), "");
    execute(publish);
    assert.equal(refs(), ref);
  });
});

test("scheduled cleanup preserves active refs, expires legacy refs and rejects stale leases", () => {
  fixture(({ execute, git, remote, ref, refs, tip }) => {
    execute(publish);
    const first = tip();
    execute(publish);
    const second = tip();
    const legacy = "refs/heads/visual-review/100-1";
    git("--git-dir", remote, "update-ref", legacy, first);
    const old = "2000-01-01T00:00:00Z";
    const inventory = (sha) =>
      "visual-review/pr-42\t" + sha + "\t" + old + "\nvisual-review/100-1\t" + first + "\t" + old;
    execute(cleanup, { PR_NUMBER: "", INVENTORY: inventory(second) });
    assert.equal(refs(), ref);
    git("--git-dir", remote, "update-ref", legacy, first);
    execute(cleanup, { PR_NUMBER: "", PR_STATE: "closed", INVENTORY: inventory(first) }, 1);
    assert.equal(refs(), ref);
    assert.equal(tip(), second);
    execute(cleanup, { PR_NUMBER: "", PR_STATE: "closed", INVENTORY: inventory(second).split("\n")[0] });
    assert.equal(refs(), "");
  });
});

test("successful visual verification skips branch publication but retains artifact upload", () => {
  const source = readFileSync(new URL("../../.github/workflows/ui-visual.yaml", import.meta.url), "utf8");
  const job = source.split("  publish-review:\n")[1];
  assert.match(job, /needs\.visual\.result != 'success'/);
  assert.match(source.split("  publish-review:\n")[0], /name: Upload visual review evidence/);
});
