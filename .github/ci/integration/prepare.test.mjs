import assert from "node:assert/strict";
import { test } from "node:test";

import { formatPreparationLog, preparationColorsEnabled, preparationTasks } from "./prepare.mjs";

test("preserves deployment commands, dependencies, bounded deadlines and token isolation", () => {
  const env = {
    PROFILE: "minikube",
    MINIKUBE_DRIVER: "docker",
    MINIKUBE_CONTAINER_RUNTIME: "docker",
    MINIKUBE_KUBERNETES_VERSION: "v1.37.0",
    MINIKUBE_CPUS: "2",
    MINIKUBE_MEMORY: "6000m",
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
  assert.equal(cluster.commands[0].command, "bash");
  assert.equal(cluster.commands[0].args[0], ".github/ci/integration/start-minikube.sh");
  assert.ok(cluster.commands[0].args.includes("--kubernetes-version=v1.37.0"));
  assert.deepEqual(services.commands[0].args, ["kubernetes:prepare:services"]);
  assert.deepEqual(
    e2e.commands.map((command) => command.retry),
    [true, false, false, false, true],
  );
  assert.ok(e2e.commands.every((command) => command.cwd === "e2e"));
  assert.equal(build.commands[0].args.at(-1), "integration-ci");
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
