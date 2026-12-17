import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { Agent, request } from "node:http";
import { join } from "node:path";
import { performance } from "node:perf_hooks";
import { setTimeout as sleep } from "node:timers/promises";

const profile = process.env.PROFILE;
const namespace = process.env.NAMESPACE;
const gateway = process.env.GATEWAY_NAME;
const evidence = join(process.env.RUNNER_TEMP, "taskmigo-gateway-transport");
const label = "taskmigo.io/transport-probe";
const names = ["original", "aligned", "fault-control", "fault-retry", "fault-reset"];
const routeName = (variant) => "taskmigo-probe-" + variant;
const metadata = (name) => ({ name, namespace, labels: { [label]: "true" } });
const k = (args, input) =>
  execFileSync("minikube", ["-p", profile, "kubectl", "--", ...args], {
    encoding: "utf8",
    input,
    timeout: 35000,
  });
const get = (kind, name) => JSON.parse(k(["-n", namespace, "get", kind, name, "-o", "json"]));
const save = (name, value) => writeFileSync(join(evidence, name), JSON.stringify(value, null, 2) + "\n");

const faultPath = "/_next/static/taskmigo-transport-control.js";
const faultSource = `
  import { createServer } from "node:http";
  const attempts = new Map();
  createServer((req, res) => {
    const key = req.headers["x-taskmigo-probe-case"];
    if (req.method !== "GET" || req.url !== "${faultPath}" || !key) {
      res.writeHead(404).end();
      return;
    }
    const count = (attempts.get(key) ?? 0) + 1;
    attempts.set(key, count);
    console.log(JSON.stringify({ key, count }));
    if ((key.includes("always") || count === 1) && !key.includes("status")) {
      req.socket.resetAndDestroy();
    } else if (key.includes("status") && count === 1) {
      res.writeHead(503).end();
    } else {
      res.writeHead(200, { "x-taskmigo-probe-attempt": String(count) }).end("recovered");
    }
  }).listen(3000, "0.0.0.0");
`;

function sample(url, host, agent, variant, key) {
  return new Promise((resolve) => {
    const started = performance.now();
    const timing = () => ({ elapsedMs: Math.round(performance.now() - started) });
    const headers = { Host: host };
    if (variant) headers["x-taskmigo-transport-probe"] = variant;
    if (key) headers["x-taskmigo-probe-case"] = key;
    const req = request(url, { agent, headers, signal: AbortSignal.timeout(8000) }, (res) => {
      const hash = createHash("sha256");
      res.on("data", (chunk) => hash.update(chunk));
      res.on("error", (error) => resolve({ error: error.code ?? error.message, ...timing() }));
      res.on("end", () =>
        resolve({
          status: res.statusCode,
          hash: hash.digest("hex"),
          downstreamReused: req.reusedSocket,
          attempt: res.headers["x-taskmigo-probe-attempt"] ?? null,
          ...timing(),
        }),
      );
    });
    req.on("error", (error) => resolve({ error: error.code ?? error.message, ...timing() }));
    req.end();
  });
}

const client = get("httproute", "taskmigo-client");
const host = client.spec.hostnames[0];
const staticIndex = client.spec.rules.findIndex((rule) =>
  rule.matches?.some((match) => match.method === "GET" && match.path?.value === "/_next/static"),
);
const staticRule = client.spec.rules[staticIndex];
assert.deepEqual(staticRule.retry, { attempts: 1, codes: [503] });
const asset = readFileSync(join(process.env.RUNNER_TEMP, "taskmigo-static-asset-gateway.jsonl"), "utf8")
  .trim()
  .split("\n")
  .map(JSON.parse)
  .find(
    (entry) =>
      entry.method === "GET" && entry.response_code === 200 && /^\/_next\/static\/[\w./-]+\.js$/.test(entry.path),
  )?.path;
assert.ok(asset, "No successful real JS chunk in E2E access log");
const idle = JSON.parse(readFileSync(join(evidence, "client-keep-alive.json"), "utf8"));
assert.ok(idle.event === "server-fin" && Number.isFinite(idle.idleMs) && idle.idleMs > 4000 && idle.idleMs < 10000);
const ip = execFileSync("minikube", ["-p", profile, "ip"], { encoding: "utf8" }).trim();
const url = (path) => "http://" + ip + path;
const agents = Object.fromEntries(names.map((name) => [name, new Agent({ keepAlive: true, maxSockets: 1 })]));

const resources = names.map((variant) => {
  const fault = variant.startsWith("fault-");
  return {
    apiVersion: "gateway.networking.k8s.io/v1",
    kind: "HTTPRoute",
    metadata: metadata(routeName(variant)),
    spec: {
      parentRefs: client.spec.parentRefs,
      hostnames: [host],
      rules: [
        {
          matches: [
            {
              method: "GET",
              path: { type: "Exact", value: fault ? faultPath : asset },
              headers: [{ name: "x-taskmigo-transport-probe", value: variant }],
            },
          ],
          // The installed Gateway API schema requires attempts >= 1 when retry is present.
          // Omit it for controls; the xDS check below proves no retry policy is active.
          ...(variant === "fault-retry" ? { retry: staticRule.retry } : {}),
          backendRefs: fault ? [{ name: "taskmigo-probe-fault", port: 3000 }] : staticRule.backendRefs,
        },
      ],
    },
  };
});
resources.push(
  {
    apiVersion: "gateway.envoyproxy.io/v1alpha1",
    kind: "BackendTrafficPolicy",
    metadata: metadata("taskmigo-probe-aligned"),
    spec: {
      targetRefs: [{ group: "gateway.networking.k8s.io", kind: "HTTPRoute", name: routeName("aligned") }],
      timeout: { http: { connectionIdleTimeout: "3s" } },
    },
  },
  {
    apiVersion: "gateway.envoyproxy.io/v1alpha1",
    kind: "BackendTrafficPolicy",
    metadata: metadata("taskmigo-probe-fault-reset"),
    spec: {
      targetRefs: [{ group: "gateway.networking.k8s.io", kind: "HTTPRoute", name: routeName("fault-reset") }],
      retry: {
        numRetries: 1,
        retryOn: {
          triggers: [
            "connect-failure",
            "refused-stream",
            "unavailable",
            "cancelled",
            "retriable-status-codes",
            "reset",
          ],
          httpStatusCodes: [503],
        },
      },
    },
  },
  {
    apiVersion: "v1",
    kind: "Pod",
    metadata: metadata("taskmigo-probe-fault"),
    spec: {
      automountServiceAccountToken: false,
      restartPolicy: "Never",
      containers: [
        {
          name: "fault",
          image: "taskmigo-client:integration",
          imagePullPolicy: "Never",
          command: ["node", "--input-type=module", "-e", faultSource],
          ports: [{ containerPort: 3000 }],
          readinessProbe: { tcpSocket: { port: 3000 } },
        },
      ],
    },
  },
  {
    apiVersion: "v1",
    kind: "Service",
    metadata: metadata("taskmigo-probe-fault"),
    spec: { selector: { [label]: "true" }, ports: [{ port: 3000, targetPort: 3000 }] },
  },
);

let forward;
const report = { asset, measuredIdleMs: idle.idleMs, config: [], samples: [], faultControls: [] };
const admin = async (path) => {
  const response = await fetch("http://127.0.0.1:19091" + path, {
    signal: AbortSignal.timeout(5000),
  });
  assert.ok(response.ok, "Gateway admin HTTP " + response.status);
  return response.json();
};
const clusterName = (variant) => "httproute/" + namespace + "/" + routeName(variant) + "/rule/0";
const configProjection = (dump) => {
  const clusters = dump.configs.flatMap((config) => config.dynamic_active_clusters ?? []);
  const virtualHosts = dump.configs.flatMap((config) =>
    (config.dynamic_route_configs ?? []).flatMap((entry) => entry.route_config?.virtual_hosts ?? []),
  );
  return [...names, "deployed-static"].map((variant) => {
    const name =
      variant === "deployed-static"
        ? "httproute/" + namespace + "/taskmigo-client/rule/" + staticIndex
        : clusterName(variant);
    const cluster = clusters.find((entry) => entry.cluster.name === name)?.cluster;
    const targetsCluster = (entry) =>
      entry.route?.cluster === name ||
      (entry.route?.weighted_clusters?.clusters?.length === 1 &&
        entry.route.weighted_clusters.clusters[0].name === name);
    const virtualHost = virtualHosts.find((entry) => entry.routes?.some(targetsCluster));
    const route = virtualHost?.routes.find(targetsCluster);
    const retry = route?.route?.retry_policy ?? virtualHost?.retry_policy;
    return {
      variant,
      cluster: Boolean(cluster),
      route: Boolean(route),
      retries: retry ? (retry.num_retries ?? 1) : 0,
      retryOn: retry?.retry_on ?? null,
      retryCodes: retry?.retriable_status_codes ?? [],
      idleTimeout:
        cluster?.typed_extension_protocol_options?.["envoy.extensions.upstreams.http.v3.HttpProtocolOptions"]
          ?.common_http_protocol_options?.idle_timeout ?? null,
    };
  });
};
const stats = async () => {
  const filter =
    "taskmigo-probe-.*(upstream_cx_total|upstream_cx_idle_timeout|upstream_cx_destroy_remote|upstream_rq_total|upstream_rq_retry|upstream_rq_503|upstream_rq_rx_reset)$";
  return (await admin("/stats?format=json&filter=" + encodeURIComponent(filter))).stats;
};

try {
  const manifest = JSON.stringify({ apiVersion: "v1", kind: "List", items: resources });
  k(["apply", "--dry-run=server", "-f", "-"], manifest);
  k(["apply", "-f", "-"], manifest);
  k(["-n", namespace, "wait", "--for=condition=Ready", "pod/taskmigo-probe-fault", "--timeout=30s"]);
  const selector =
    "gateway.envoyproxy.io/owning-gateway-name=" +
    gateway +
    ",gateway.envoyproxy.io/owning-gateway-namespace=" +
    namespace;
  const pod = k([
    "-n",
    "envoy-gateway-system",
    "get",
    "pods",
    "-l",
    selector,
    "-o",
    "jsonpath={.items[0].metadata.name}",
  ]);
  forward = spawn(
    "minikube",
    [
      "-p",
      profile,
      "kubectl",
      "--",
      "-n",
      "envoy-gateway-system",
      "port-forward",
      "--address",
      "127.0.0.1",
      "pod/" + pod,
      "19091:19000",
    ],
    { stdio: "ignore" },
  );
  for (let attempt = 0; attempt < 30; attempt++) {
    try {
      report.config = configProjection(await admin("/config_dump"));
      if (
        report.config.every((entry) => entry.cluster && entry.route) &&
        report.config.find((entry) => entry.variant === "aligned").idleTimeout === "3s" &&
        report.config
          .find((entry) => entry.variant === "fault-reset")
          .retryOn?.split(",")
          .includes("reset")
      )
        break;
    } catch {
      // The port-forward and xDS configuration reconcile asynchronously.
    }
    await sleep(1000);
  }
  assert.ok(
    report.config.length === 6 &&
      report.config.every(
        (entry) =>
          entry.cluster &&
          entry.route &&
          entry.retries === (["fault-retry", "fault-reset", "deployed-static"].includes(entry.variant) ? 1 : 0),
      ),
    "Unexpected xDS route/retry configuration",
  );
  assert.equal(report.config.find((entry) => entry.variant === "aligned").idleTimeout, "3s");
  assert.notEqual(report.config.find((entry) => entry.variant === "original").idleTimeout, "3s");
  const faultPolicy = report.config.find((entry) => entry.variant === "fault-retry");
  const deployedPolicy = report.config.find((entry) => entry.variant === "deployed-static");
  assert.equal(faultPolicy.retryOn, deployedPolicy.retryOn);
  assert.deepEqual(faultPolicy.retryCodes, deployedPolicy.retryCodes);
  const resetPolicy = report.config.find((entry) => entry.variant === "fault-reset");
  assert.ok(!deployedPolicy.retryOn.split(",").includes("reset"), "Deployed policy unexpectedly changed");
  assert.deepEqual(resetPolicy.retryOn.split(",").sort(), [...deployedPolicy.retryOn.split(","), "reset"].sort());
  assert.deepEqual(resetPolicy.retryCodes, deployedPolicy.retryCodes);
  report.before = await stats();

  // The HTTPRoute policy is a negative control for an established TCP reset (CI #840).
  // The isolated BackendTrafficPolicy candidate differs only by the reset trigger.
  for (const [variant, key, status, finalAttempt, expectedCount] of [
    ["fault-control", "control-once", 503, null, 1],
    ["fault-retry", "legacy-once", 503, null, 1],
    ["fault-retry", "legacy-status", 200, "2", 2],
    ["fault-reset", "reset-once", 200, "2", 2],
    ["fault-reset", "reset-status", 200, "2", 2],
    ["fault-reset", "reset-always", 503, null, 2],
  ]) {
    const result = await sample(url(faultPath), host, agents[variant], variant, key);
    report.faultControls.push({ variant, key, expectedStatus: status, finalAttempt, expectedCount, ...result });
  }
  const attempts = k(["-n", namespace, "logs", "taskmigo-probe-fault"]).trim().split("\n").map(JSON.parse);
  report.faultAttempts = attempts;
  for (const control of report.faultControls) {
    control.actualCount = attempts.filter((entry) => entry.key === control.key).length;
    control.passed =
      control.status === control.expectedStatus &&
      control.attempt === control.finalAttempt &&
      control.actualCount === control.expectedCount;
  }
  save("real-get-experiment.json", report);

  const expected = await sample(url(asset), host, false);
  assert.equal(expected.status, 200);
  const offsets = [-100, -30, -10, 0, 10, 30, 100, 0, -10, 10, 0, 0];
  for (const offset of offsets) {
    for (const variant of ["original", "aligned"]) {
      const before = await sample(url(asset), host, agents[variant], variant);
      const started = performance.now();
      await sleep(idle.idleMs + offset);
      const actualDelayMs = Math.round(performance.now() - started);
      const after = await sample(url(asset), host, agents[variant], variant);
      const valid = (value) => value.status === 200 && value.hash === expected.hash;
      report.samples.push({
        variant,
        offset,
        actualDelayMs,
        before,
        after,
        passed: valid(before) && valid(after),
      });
      save("real-get-experiment.json", report);
    }
  }
  report.after = await stats();
  report.summary = ["original", "aligned"].map((variant) => ({
    variant,
    trials: report.samples.filter((entry) => entry.variant === variant).length,
    failed: report.samples.filter((entry) => entry.variant === variant && !entry.passed).length,
  }));
  const delta = (variant, counter) => {
    const name = "cluster." + clusterName(variant) + "." + counter;
    const value = (stats) => stats.find((entry) => entry.name === name)?.value ?? 0;
    return value(report.after) - value(report.before);
  };
  for (const variant of ["original", "aligned"]) {
    assert.ok(delta(variant, "upstream_rq_total") > 0, variant + " route did not receive traffic");
  }
  assert.ok(delta("aligned", "upstream_cx_idle_timeout") > 0, "No aligned upstream idle close observed");
  console.log(JSON.stringify(report.summary));
  assert.ok(
    report.faultControls.every((control) => control.passed),
    "Static fault differential controls failed",
  );
  assert.ok(
    report.samples.filter((entry) => entry.variant === "aligned").every((entry) => entry.passed),
    "Aligned timeout experiment failed",
  );
} catch (error) {
  report.error = error.message;
  throw error;
} finally {
  save("real-get-experiment.json", report);
  for (const agent of Object.values(agents)) agent.destroy();
  forward?.kill();
  k([
    "-n",
    namespace,
    "delete",
    "httproute,backendtrafficpolicy,pod,service",
    "-l",
    label + "=true",
    "--ignore-not-found",
    "--wait=false",
  ]);
}
