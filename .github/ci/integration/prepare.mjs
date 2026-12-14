import { runTasks } from "./task-runner.mjs";

const minute = 60_000;

const taskColors = new Map([
  ["Minikube startup", 36],
  ["E2E setup", 34],
  ["Docker image build", 35],
  ["PostgreSQL and Gateway preparation", 33],
]);

const statusColors = new Map([
  ["start", 36],
  ["running", 33],
  ["retry", 33],
  ["passed", 32],
  ["failed", 31],
  ["timed out", 31],
  ["cancelled", 90],
  ["skipped", 90],
]);

const color = (text, code) => "\x1b[" + code + "m" + text + "\x1b[0m";

export function formatPreparationLog(line, kind, enabled) {
  if (!enabled) return line;
  const boundary = line.indexOf("] ");
  if (!line.startsWith("[") || boundary < 0) return line;
  const prefix = line.slice(0, boundary + 1);
  const body = line.slice(boundary + 2);
  const taskName = prefix.slice(1, -1).split(" / ")[0];
  const taskColor = taskColors.get(taskName);
  const statusColor = statusColors.get(kind);
  return (taskColor ? color(prefix, taskColor) : prefix) + " " + (statusColor ? color(body, statusColor) : body);
}

export function preparationColorsEnabled(env) {
  return env.NO_COLOR === undefined && env.FORCE_COLOR !== "0";
}

export function preparationTasks(env) {
  const setupEnv = { ...env };
  for (const key of [
    "ACTIONS_RUNTIME_TOKEN",
    "ACTIONS_CACHE_URL",
    "ACTIONS_RESULTS_URL",
    "ACTIONS_ID_TOKEN_REQUEST_TOKEN",
    "ACTIONS_ID_TOKEN_REQUEST_URL",
    "INPUT_GITHUB-TOKEN",
    "GITHUB_TOKEN",
    "GH_TOKEN",
  ]) {
    delete setupEnv[key];
  }
  const buildEnv = {
    ...setupEnv,
    ACTIONS_RUNTIME_TOKEN: env.ACTIONS_RUNTIME_TOKEN,
    ACTIONS_RESULTS_URL: env.ACTIONS_RESULTS_URL,
    ACTIONS_CACHE_SERVICE_V2: "true",
  };
  const command = (name, executable, args, options = {}) => ({
    name,
    command: executable,
    args,
    env: setupEnv,
    ...options,
  });
  const e2e = (name, executable, args, retry = false) => command(name, executable, args, { cwd: "e2e", retry });

  return [
    {
      name: "Minikube startup",
      timeoutMs: 8 * minute,
      commands: [
        command("start", "bash", [
          ".github/ci/integration/start-minikube.sh",
          "start",
          "-p",
          setupEnv.PROFILE,
          "--wait=false",
          "--driver=" + setupEnv.MINIKUBE_DRIVER,
          "--container-runtime=" + setupEnv.MINIKUBE_CONTAINER_RUNTIME,
          "--kubernetes-version=" + setupEnv.MINIKUBE_KUBERNETES_VERSION,
          "--cpus=" + setupEnv.MINIKUBE_CPUS,
          "--memory=" + setupEnv.MINIKUBE_MEMORY,
        ]),
      ],
    },
    {
      name: "E2E setup",
      timeoutMs: 5 * minute,
      commands: [
        e2e("install dependencies", "pnpm", ["install", "--frozen-lockfile"], true),
        e2e("typecheck", "pnpm", ["run", "typecheck"]),
        e2e("reporter tests", "node", [
          "--test",
          "reporting/scenario-validator.test.mjs",
          "reporting/github-summary.test.mjs",
        ]),
        e2e("scenario validation", "pnpm", [
          "exec",
          "playwright",
          "test",
          "--list",
          "--reporter=./reporting/scenario-validator.mjs",
        ]),
        e2e("install Chromium", "pnpm", ["exec", "playwright", "install", "--with-deps", "chromium"], true),
      ],
    },
    {
      name: "Docker image build",
      timeoutMs: 15 * minute,
      commands: [
        command(
          "build",
          "docker",
          ["buildx", "bake", "--file", ".github/docker-bake.integration.hcl", "--progress=plain", "integration-ci"],
          {
            env: buildEnv,
            retry: true,
          },
        ),
      ],
    },
    {
      name: "PostgreSQL and Gateway preparation",
      after: "Minikube startup",
      timeoutMs: 5 * minute,
      commands: [command("prepare services", "task", ["kubernetes:prepare:services"])],
    },
  ];
}

export async function prepareIntegration(core, env = process.env) {
  const runtimeToken = env.ACTIONS_RUNTIME_TOKEN;
  if (!runtimeToken || !env.ACTIONS_RESULTS_URL) {
    throw new Error("GitHub Actions build cache runtime is unavailable.");
  }
  core.setSecret(runtimeToken);

  const controller = new AbortController();
  const cancel = () => controller.abort(new Error("Runner cancelled preparation"));
  process.once("SIGINT", cancel);
  process.once("SIGTERM", cancel);
  try {
    const enabled = preparationColorsEnabled(env);
    const result = await runTasks(preparationTasks(env), {
      log: (line, kind) => core.info(formatPreparationLog(line, kind, enabled)),
      secrets: [runtimeToken],
      signal: controller.signal,
    });
    core.info("Parallel preparation wall time: " + result.seconds.toFixed(1) + "s");
    await core.summary
      .addHeading("Integration preparation")
      .addTable([
        ["Task", "Status", "Start offset (s)", "Duration (s)", "Command attempts"].map((data) => ({
          data,
          header: true,
        })),
        ...result.tasks.map((row) => [
          row.name,
          row.status,
          row.startedAt.toFixed(1),
          row.seconds.toFixed(1),
          String(row.attempts),
        ]),
      ])
      .addRaw("Parallel wall time: " + result.seconds.toFixed(1) + "s", true)
      .write();
    if (!result.success) core.setFailed(result.failure);
  } finally {
    process.removeListener("SIGINT", cancel);
    process.removeListener("SIGTERM", cancel);
  }
}
