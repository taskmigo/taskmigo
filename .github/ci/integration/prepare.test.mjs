import assert from "node:assert/strict";
import { test } from "node:test";

import { formatPreparationLog, preparationColorsEnabled, preparationTasks } from "./prepare.mjs";

test("preserves deployment commands, dependencies, bounded deadlines and token isolation", () => {
  const env = {
    KIND_CLUSTER: "taskmigo-integration",
    KIND_TOPOLOGY: "multi-node",
    ACTIONS_RUNTIME_TOKEN: "cache-token",
    ACTIONS_RESULTS_URL: "https://cache.invalid/",
    GITHUB_TOKEN: "github-token",
    GH_TOKEN: "gh-token",
    ACTIONS_ID_TOKEN_REQUEST_TOKEN: "oidc-token",
    ACTIONS_CACHE_URL: "https://legacy-cache.invalid/",
  };
  const tasks = preparationTasks(env);
  const [cluster, e2e, build, services] = tasks;
  assert.deepEqual(
    tasks.map((task) => task.timeoutMs),
    [480000, 300000, 900000, 300000],
  );
  assert.equal(services.after, cluster.name);
  assert.equal(cluster.name, "Kind cluster startup");
  assert.equal(cluster.commands[0].command, "task");
  assert.deepEqual(cluster.commands[0].args, ["kubernetes:cluster:create"]);
  assert.equal(cluster.commands[0].env.KIND_TOPOLOGY, "multi-node");
  assert.deepEqual(services.commands[0].args, ["kubernetes:prepare:services"]);
  assert.deepEqual(
    e2e.commands.map((command) => command.retry),
    [true, false, false, false, true],
  );
  assert.ok(e2e.commands.every((command) => command.cwd === "e2e"));
  assert.deepEqual(build.commands[0].args.slice(5), ["integration-ci"]);
  const [, , onNext] = preparationTasks({ ...env, GITHUB_EVENT_NAME: "push" });
  assert.deepEqual(onNext.commands[0].args.slice(5), ["integration-ci", "integration-cache"]);
  assert.equal(build.commands[0].env.ACTIONS_RUNTIME_TOKEN, "cache-token");
  assert.equal(build.commands[0].env.ACTIONS_RESULTS_URL, "https://cache.invalid/");
  for (const task of tasks) {
    for (const command of task.commands) {
      for (const key of ["GITHUB_TOKEN", "GH_TOKEN", "ACTIONS_ID_TOKEN_REQUEST_TOKEN", "ACTIONS_CACHE_URL"]) {
        assert.equal(command.env[key], undefined);
      }
      if (task !== build) {
        assert.equal(command.env.ACTIONS_RUNTIME_TOKEN, undefined);
        assert.equal(command.env.ACTIONS_RESULTS_URL, undefined);
      }
    }
  }
});

test("colors task prefixes and trusted statuses, not child output", () => {
  const line = "[Docker image build] FAILED 12.0s";
  assert.equal(
    formatPreparationLog(line, "failed", true),
    "\x1b[35m[Docker image build]\x1b[0m \x1b[31mFAILED 12.0s\x1b[0m",
  );
  const output = "[Docker image build / build #1] FAILED from child output";
  assert.equal(
    formatPreparationLog(output, "output", true),
    "\x1b[35m[Docker image build / build #1]\x1b[0m FAILED from child output",
  );
  assert.equal(formatPreparationLog(line, "failed", false), line);
  assert.equal(formatPreparationLog("unprefixed summary", "passed", true), "unprefixed summary");
  assert.equal(preparationColorsEnabled({}), true);
  assert.equal(preparationColorsEnabled({ NO_COLOR: "" }), false);
  assert.equal(preparationColorsEnabled({ FORCE_COLOR: "0" }), false);
});
