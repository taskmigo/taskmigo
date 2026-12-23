import { execFile } from "node:child_process";
import { promisify } from "node:util";

import { expect } from "@playwright/test";

export type Application = "web" | "client";

export interface ClusterConfig {
  context: string;
  namespace: string;
  release: string;
}

interface Pod {
  metadata: { name: string; deletionTimestamp?: string };
  status: { podIP?: string; conditions?: { type: string; status: string }[] };
}

const run = promisify(execFile);

/** Returns nothing when the tested deployment is not on a cluster that the tests may change. */
export const clusterConfigFromEnvironment = (): ClusterConfig | undefined => {
  const context = process.env["E2E_KUBE_CONTEXT"];
  const namespace = process.env["E2E_KUBE_NAMESPACE"];

  return context && namespace
    ? { context, namespace, release: process.env["E2E_KUBE_RELEASE"] ?? "taskmigo" }
    : undefined;
};

/** Observes and disturbs the Kubernetes deployment under test. Only tests that hold the exclusive lock may disturb it. */
export class Cluster {
  constructor(private readonly config: ClusterConfig) {}

  /** Replaces every pod as an update does, and waits until the old pods have stopped. */
  async restart(application: Application): Promise<void> {
    const replaced = await this.pods(application);
    await this.kubectl("rollout", "restart", this.deployment(application));
    await this.kubectl("rollout", "status", this.deployment(application), "--timeout=180s");
    await this.kubectl(
      "wait",
      "--for=delete",
      "--timeout=90s",
      ...replaced.map(({ metadata }) => `pod/${metadata.name}`),
    );
  }

  /** Kills one pod without any shutdown, and waits until a new pod has replaced it. */
  async losePod(application: Application): Promise<void> {
    const before = await this.pods(application);
    const lost = before[0]!.metadata.name;
    await this.kubectl("delete", "pod", lost, "--grace-period=0", "--force", "--wait=false");
    await expect
      .poll(
        async () => {
          const names = (await this.pods(application)).map(({ metadata }) => metadata.name);
          return !names.includes(lost) && names.length === before.length;
        },
        { timeout: 180_000 },
      )
      .toBe(true);
  }

  async stopRedis(): Promise<void> {
    await this.kubectl("scale", "deployment/redis", "--replicas=0");
    await this.kubectl("wait", "--for=delete", "pod", "-l", "app=redis", "--timeout=60s");
  }

  async hasRedisSentinel(): Promise<boolean> {
    return (await this.kubectl("get", "configmap/redis-start", "-o", "jsonpath={.data.mode}")) === "sentinel";
  }

  /** Kills the primary without any shutdown. Its replica and the Sentinels share the pod and continue. */
  async loseRedisPrimary(): Promise<void> {
    await this.kubectl("exec", "deployment/redis", "--", "pkill", "-9", "-f", "redis-server.*:6379");
  }

  async startRedis(): Promise<void> {
    await this.kubectl("scale", "deployment/redis", "--replicas=1");
    await this.kubectl("rollout", "status", "deployment/redis", "--timeout=120s");
  }

  /** Counts session renewals of the client by outcome. */
  async renewals(since: Date): Promise<Record<string, number>> {
    return this.outcomes("client", since, /"event":"taskmigo\.session\.renewal","outcome":"(\w+)"/g);
  }

  /** Counts refresh token rotations of the authorization server by outcome. */
  async rotations(since: Date): Promise<Record<string, number>> {
    return this.outcomes("web", since, /OAuth refresh grant outcome=(\w+)/g);
  }

  /** Counts the ready pods that have not served a request to the path, according to the gateway. */
  async idlePods(application: Application, path: string, since: Date): Promise<number> {
    const log = await this.kubectlIn(
      "envoy-gateway-system",
      ...["logs", "-l", `gateway.envoyproxy.io/owning-gateway-namespace=${this.config.namespace}`, "-c", "envoy"],
      ...["--prefix=false", "--tail=-1", `--since-time=${since.toISOString()}`],
    );
    const served = new Set(
      log
        .split("\n")
        .filter((line) => line.startsWith("{"))
        .map((line) => JSON.parse(line) as Record<string, string | null>)
        .filter((entry) => entry["x-envoy-origin-path"]?.startsWith(path))
        .map((entry) => entry["upstream_host"]?.split(":")[0]),
    );

    return (await this.pods(application)).filter(({ status }) => !served.has(status.podIP)).length;
  }

  private async outcomes(application: Application, since: Date, pattern: RegExp): Promise<Record<string, number>> {
    const counts: Record<string, number> = {};
    for (const { metadata } of await this.pods(application)) {
      const log = await this.kubectl("logs", metadata.name, `--since-time=${since.toISOString()}`);
      for (const [, outcome] of log.matchAll(pattern)) counts[outcome!] = (counts[outcome!] ?? 0) + 1;
    }

    return counts;
  }

  private async pods(application: Application): Promise<Pod[]> {
    const selector = `app.kubernetes.io/component=${application},app.kubernetes.io/instance=${this.config.release}`;
    const { items } = JSON.parse(await this.kubectl("get", "pods", "-l", selector, "-o", "json")) as { items: Pod[] };

    return items.filter(
      ({ metadata, status }) =>
        !metadata.deletionTimestamp &&
        status.conditions?.some((condition) => condition.type === "Ready" && condition.status === "True"),
    );
  }

  private deployment(application: Application): string {
    return `deployment/${this.config.release}-${application}`;
  }

  private async kubectl(...input: string[]): Promise<string> {
    return this.kubectlIn(this.config.namespace, ...input);
  }

  private async kubectlIn(namespace: string, ...input: string[]): Promise<string> {
    const { stdout } = await run("kubectl", ["--context", this.config.context, "-n", namespace, ...input], {
      maxBuffer: 256 * 1024 * 1024,
    });

    return stdout;
  }
}
