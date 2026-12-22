const signals = {
  spans: "spans",
  logs: "log_records",
  metrics: "metric_points",
};
const dropMetrics = [
  "otelcol_processor_refused",
  "otelcol_receiver_refused",
  "otelcol_exporter_send_failed",
  "otelcol_exporter_enqueue_failed",
  "otelcol_processor_dropped",
];

/** Sums the collector's own refusal/failure counters per signal from Prometheus text. */
export function droppedCounts(prometheusText) {
  const dropped = Object.fromEntries(Object.keys(signals).map((signal) => [signal, 0]));
  for (const line of prometheusText.split("\n")) {
    if (line.startsWith("#") || !line.trim()) continue;
    const match = /^([a-zA-Z_:][a-zA-Z0-9_:]*)(?:\{[^}]*\})?\s+([0-9.eE+-]+)/.exec(line);
    if (!match) continue;
    const [, name, value] = match;
    for (const [signal, unit] of Object.entries(signals)) {
      if (dropMetrics.some((prefix) => name.startsWith(`${prefix}_${unit}`))) {
        dropped[signal] += Math.round(Number(value)) || 0;
      }
    }
  }
  return dropped;
}

export function collectorStatus({ metricsText, flushed }) {
  const status = { flushed: Boolean(flushed), dropped: { spans: 0, logs: 0, metrics: 0 } };
  if (metricsText === undefined) {
    status.error = "collector metrics unavailable";
    return status;
  }
  status.dropped = droppedCounts(metricsText);
  return status;
}
