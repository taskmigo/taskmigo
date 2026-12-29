import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import { type PublicationOptions, publishOrExplain, publishReview } from "./publish.ts";
import type { ReviewMetadata } from "./report.ts";

const env = {
  GITHUB_REPOSITORY: "taskmigo/taskmigo",
  GITHUB_RUN_ID: "123",
  GITHUB_RUN_ATTEMPT: "2",
  ARTIFACT_ID: "456",
  SOURCE_SHA: "a".repeat(40),
  COMPARISON: "failure",
  CAPTURE: "success",
  PR_NUMBER: "7",
};
const remote = "https://github.com/taskmigo/taskmigo.git";

/** Records every call and answers like git and gh would; `answers` overrides by the first matching prefix. */
function harness(overrides: Partial<PublicationOptions> = {}, answers: Record<string, string | Error> = {}) {
  const calls: string[] = [];
  const summary: string[] = [];
  const warnings: string[] = [];
  const respond = (program: string, args: string[]) => {
    const line = program + " " + args.join(" ");
    calls.push(line);
    for (const [prefix, value] of Object.entries(answers)) {
      if (line.startsWith(prefix)) {
        if (value instanceof Error) throw value;

        return value;
      }
    }

    return "";
  };
  const options: PublicationOptions = {
    env,
    evidence: "/evidence",
    review: "/review",
    canonical: "docs/design",
    git: (...args) => respond("git", args),
    gh: (...args) => respond("gh", args),
    prepareReview: (evidence, review, settings) => calls.push("prepare " + evidence + " " + JSON.stringify(settings)),
    summarize: (metadata, settings) => "SUMMARY " + metadata.capture + " " + settings.commit,
    readMetadata: () => ({ capture: "report" }) as ReviewMetadata,
    hasImages: () => true,
    warn: (message) => warnings.push(message),
    appendSummary: (text) => summary.push(text),
    ...overrides,
  };

  return { options, calls, summary, warnings };
}

const open = { "gh api repos/taskmigo/taskmigo/pulls/7 --jq [.state": "open\t" + "a".repeat(40) };
const answers = (extra: Record<string, string | Error> = {}) => ({
  "git write-tree": "tree1",
  "git -c": "commit1",
  ...open,
  ...extra,
});

test("publishes a first report for an open pull request and writes the Summary", () => {
  const { options, calls, summary } = harness(
    {},
    answers({ "gh api repos/taskmigo/taskmigo/pulls/7 --jq .state": "open" }),
  );

  assert.equal(publishReview(options), "published");
  assert(
    calls[0]?.startsWith('prepare /evidence {"canonical":"docs/design","capture":"success","comparison":"failure"}'),
  );
  assert(calls.includes("git add -- README.md reviews"));
  assert(calls.includes("git add -- images"));
  assert(calls.includes("gh auth setup-git"));
  assert(
    calls.some(
      (call) =>
        call.startsWith("git -c user.name=github-actions") &&
        call.includes("commit-tree tree1 -m Visual review 123 attempt 2"),
    ),
  );
  assert(!calls.some((call) => call.includes(" -p ")), "A first report has no parent");
  assert(
    calls.includes(
      "git push --force-with-lease=refs/heads/visual-review/pr-7-123-2: " +
        remote +
        " commit1:refs/heads/visual-review/pr-7-123-2",
    ),
  );
  assert.deepEqual(summary, ["SUMMARY report commit1"]);
});

test("replaces an existing PR snapshot with an independent root and leases it", () => {
  const { options, calls } = harness(
    {},
    answers({
      "git ls-remote": "abc\trefs/heads/visual-review/pr-7-123-2",
      "git rev-parse FETCH_HEAD": "tip1",
      "gh api repos/taskmigo/taskmigo/pulls/7 --jq .state": "open",
    }),
  );
  publishReview(options);

  assert(calls.includes("git fetch --quiet --no-tags " + remote + " refs/heads/visual-review/pr-7-123-2"));
  assert(!calls.some((call) => call.includes("commit-tree tree1 -p tip1 -m")));
  assert(
    calls.includes(
      "git push --force-with-lease=refs/heads/visual-review/pr-7-123-2:tip1 " +
        remote +
        " commit1:refs/heads/visual-review/pr-7-123-2",
    ),
  );
});

test("does not publish when the pull request closed or its tested revision moved on", () => {
  const { options, calls, summary } = harness(
    {},
    answers({ "gh api repos/taskmigo/taskmigo/pulls/7 --jq [.state": "open\t" + "b".repeat(40) }),
  );

  assert.equal(publishReview(options), "stale");
  assert(!calls.some((call) => call.startsWith("git push")));
  assert.match(summary[0] ?? "", /publication skipped/);
  assert.match(summary[0] ?? "", /actions\/runs\/123\/artifacts\/456/);
});

test("removes only its own commit when the pull request closes during publication", () => {
  const { options, calls, summary } = harness(
    {},
    answers({ "gh api repos/taskmigo/taskmigo/pulls/7 --jq .state": "closed" }),
  );

  assert.equal(publishReview(options), "closed");
  assert(
    calls.includes(
      "git push --force-with-lease=refs/heads/visual-review/pr-7-123-2:commit1 " +
        remote +
        " :refs/heads/visual-review/pr-7-123-2",
    ),
  );
  assert.match(summary[0] ?? "", /closed during publication/);
});

test("a changed or missing review ref only warns when the closed pull request cleanup is rejected", () => {
  const { options, warnings, summary } = harness(
    {},
    answers({
      "gh api repos/taskmigo/taskmigo/pulls/7 --jq .state": "closed",
      "git push --force-with-lease=refs/heads/visual-review/pr-7-123-2:commit1": new Error("stale info"),
    }),
  );

  assert.equal(publishReview(options), "closed");
  assert.match(warnings[0] ?? "", /scheduled cleanup will reconcile/);
  assert.equal(summary.length, 1);
});

test("a push run publishes under its run and attempt without consulting a pull request", () => {
  const { options, calls } = harness({ env: { ...env, PR_NUMBER: "" } }, answers());

  assert.equal(publishReview(options), "published");
  assert(
    calls.includes(
      "git push --force-with-lease=refs/heads/visual-review/123-2: " +
        remote +
        " commit1:refs/heads/visual-review/123-2",
    ),
  );
  assert(!calls.some((call) => call.startsWith("gh api")));
});

test("rejects a malformed pull request number before touching anything", () => {
  const { options, calls } = harness({ env: { ...env, PR_NUMBER: "7; rm -rf /" } }, answers());

  assert.throws(() => publishReview(options), /Invalid pull request number/);
  assert.deepEqual(calls, []);
});

test("skips the images directory when none was produced", () => {
  const { options, calls } = harness(
    { hasImages: () => false },
    answers({ "gh api repos/taskmigo/taskmigo/pulls/7 --jq .state": "open" }),
  );
  publishReview(options);

  assert(!calls.includes("git add -- images"));
});

test("a failure is explained in the Summary and still fails the job", () => {
  const { options, summary } = harness({}, answers({ "git push": new Error("rejected") }));

  assert.throws(() => publishOrExplain(options), /rejected/);
  assert.match(summary[0] ?? "", /publication failed/);
  assert.match(summary[0] ?? "", /the original comparison result is unchanged/i);
  assert.match(
    summary[0] ?? "",
    /\[download the visual evidence\]\(https:\/\/github\.com\/taskmigo\/taskmigo\/actions\/runs\/123\/artifacts\/456\)/,
  );
});

test("real git history: a second report extends the review branch with the bot identity", () => {
  const root = mkdtempSync(join(tmpdir(), "review-publish-"));
  try {
    const bare = join(root, "remote.git");
    execFileSync("git", ["init", "--quiet", "--bare", bare]);
    const run = (name: string) => {
      const review = join(root, name);
      const { options } = harness(
        {
          remote: bare,
          review,
          env: { ...env, PR_NUMBER: "" },
          gh: () => "",
          prepareReview: (evidence, output) => {
            mkdirSync(join(output, "reviews"), { recursive: true });
            writeFileSync(join(output, "README.md"), "# " + name);
            writeFileSync(join(output, "reviews", "page.md"), name);
          },
          git: (...args) => execFileSync("git", ["-C", review, ...args], { encoding: "utf8" }).trim(),
          hasImages: () => false,
        },
        {},
      );

      return publishReview(options);
    };
    assert.equal(run("first"), "published");
    assert.equal(run("second"), "published");
    const history = execFileSync("git", ["-C", bare, "log", "--format=%an|%s", "refs/heads/visual-review/123-2"], {
      encoding: "utf8",
    })
      .trim()
      .split("\n");

    assert.deepEqual(history, [
      "github-actions|Visual review 123 attempt 2",
      "github-actions|Visual review 123 attempt 2",
    ]);
    assert.equal(
      execFileSync("git", ["-C", bare, "show", "refs/heads/visual-review/123-2:README.md"], { encoding: "utf8" }),
      "# second",
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("a failure Summary that cannot be written does not hide the publication error", () => {
  const { options } = harness({ prepareReview: () => assert.fail("publication exploded") }, {});
  options.appendSummary = () => {
    throw new Error("summary unwritable");
  };

  assert.throws(() => publishOrExplain(options), /publication exploded/);
});

test("real remote: a pull request closed during the push has its just-published ref removed", () => {
  const root = mkdtempSync(join(tmpdir(), "review-publish-closed-"));
  try {
    const bare = join(root, "remote.git");
    execFileSync("git", ["init", "--quiet", "--bare", bare]);
    const review = join(root, "review");
    const head = "a".repeat(40);
    let states = 0;
    const { options, summary } = harness(
      {
        remote: bare,
        review,
        env: { ...env, PR_NUMBER: "7", SOURCE_SHA: head },
        gh: (...args) => {
          if (args[0] === "auth") return "";

          return args.includes("--jq") && args.at(-1)?.includes("head.sha") ? "open\t" + head : (states++, "closed");
        },
        prepareReview: (evidence, output) => {
          mkdirSync(output, { recursive: true });
          mkdirSync(join(output, "reviews"), { recursive: true });
          writeFileSync(join(output, "README.md"), "# report");
          writeFileSync(join(output, "reviews", "page.md"), "page");
        },
        git: (...args) => execFileSync("git", ["-C", review, ...args], { encoding: "utf8" }).trim(),
        hasImages: () => false,
      },
      {},
    );

    assert.equal(publishReview(options), "closed");
    assert.equal(states, 1);
    assert.equal(execFileSync("git", ["-C", bare, "for-each-ref"], { encoding: "utf8" }), "");
    assert.match(summary[0] ?? "", /closed during publication/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
