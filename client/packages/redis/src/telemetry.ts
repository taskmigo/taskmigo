import "server-only";

import { metrics } from "@opentelemetry/api";

/** From a local round trip to the longest wait that a caller accepts. */
const SECONDS = [0.001, 0.0025, 0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10, 25];

/** Returns a recorder of elapsed seconds. Without configured telemetry it does nothing. */
export function durationMetric(name: string, description: string) {
  const histogram = metrics
    .getMeter("taskmigo.redis")
    .createHistogram(name, { description, unit: "s", advice: { explicitBucketBoundaries: SECONDS } });

  return (startedAt: number, attributes: Record<string, string>) =>
    histogram.record((performance.now() - startedAt) / 1000, attributes);
}
