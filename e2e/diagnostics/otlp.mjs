import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

/** Minimal OTLP/JSON helpers shared by the reporter, the artifact builder and the offline CLI. */

function encodeValue(value) {
  if (typeof value === "boolean") return { boolValue: value };
  if (Number.isInteger(value)) return { intValue: String(value) };
  if (typeof value === "number") return { doubleValue: value };
  return { stringValue: String(value) };
}

export function encodeAttributes(attributes) {
  return Object.entries(attributes)
    .filter(([, value]) => value !== undefined && value !== null)
    .map(([key, value]) => ({ key, value: encodeValue(value) }));
}

function decodeValue(value = {}) {
  if ("stringValue" in value) return value.stringValue;
  if ("intValue" in value) return Number(value.intValue);
  if ("doubleValue" in value) return value.doubleValue;
  if ("boolValue" in value) return value.boolValue;
  if (value.arrayValue) return (value.arrayValue.values ?? []).map(decodeValue);
  return undefined;
}

export function decodeAttributes(attributes = []) {
  return Object.fromEntries(attributes.map(({ key, value }) => [key, decodeValue(value)]));
}

const nanos = (millis) => String(BigInt(Math.round(millis * 1000)) * 1000n);

export function spanLine({ resource, scope = "taskmigo.e2e", span }) {
  return JSON.stringify({
    resourceSpans: [
      {
        resource: { attributes: encodeAttributes(resource) },
        scopeSpans: [
          {
            scope: { name: scope },
            spans: [
              {
                traceId: span.traceId,
                spanId: span.spanId,
                parentSpanId: span.parentSpanId ?? "",
                traceState: span.traceState,
                name: span.name,
                kind: span.kind ?? 1,
                startTimeUnixNano: nanos(span.start),
                endTimeUnixNano: nanos(span.start + (span.duration ?? 0)),
                attributes: encodeAttributes(span.attributes ?? {}),
                events: (span.events ?? []).map((event) => ({
                  name: event.name,
                  timeUnixNano: nanos(event.time ?? span.start),
                  attributes: encodeAttributes(event.attributes ?? {}),
                })),
                links: (span.links ?? []).map((link) => ({
                  traceId: link.traceId,
                  spanId: link.spanId,
                  attributes: encodeAttributes(link.attributes ?? {}),
                })),
                status: { code: span.error ? 2 : 1, message: span.error ?? "" },
              },
            ],
          },
        ],
      },
    ],
  });
}

export function logLine({ resource, scope = "taskmigo.e2e.browser", record }) {
  return JSON.stringify({
    resourceLogs: [
      {
        resource: { attributes: encodeAttributes(resource) },
        scopeLogs: [
          {
            scope: { name: scope },
            logRecords: [
              {
                timeUnixNano: nanos(record.time),
                traceId: record.traceId ?? "",
                spanId: record.spanId ?? "",
                severityText: record.severity,
                body: { stringValue: record.body },
                attributes: encodeAttributes(record.attributes ?? {}),
              },
            ],
          },
        ],
      },
    ],
  });
}

/** Flattens OTLP/JSON trace lines (collector file exporter or reporter) into plain spans. */
export function readSpans(text) {
  const spans = [];
  for (const line of text.split("\n")) {
    if (!line.trim()) continue;
    let request;
    try {
      request = JSON.parse(line);
    } catch {
      continue;
    }
    for (const resourceSpans of request.resourceSpans ?? []) {
      const resource = decodeAttributes(resourceSpans.resource?.attributes);
      for (const scopeSpans of resourceSpans.scopeSpans ?? []) {
        for (const span of scopeSpans.spans ?? []) {
          spans.push({
            traceId: span.traceId,
            spanId: span.spanId,
            parentSpanId: span.parentSpanId || undefined,
            traceState: span.traceState || undefined,
            name: span.name,
            start: Number(BigInt(span.startTimeUnixNano ?? "0") / 1000n) / 1000,
            end: Number(BigInt(span.endTimeUnixNano ?? "0") / 1000n) / 1000,
            attributes: decodeAttributes(span.attributes),
            resource,
            events: (span.events ?? []).map((event) => ({
              name: event.name,
              time: Number(BigInt(event.timeUnixNano ?? "0") / 1000n) / 1000,
              attributes: decodeAttributes(event.attributes),
            })),
            links: (span.links ?? []).map((link) => ({ traceId: link.traceId, spanId: link.spanId })),
            error: span.status?.code === 2 ? (span.status.message ?? "error") : undefined,
          });
        }
      }
    }
  }
  return spans;
}

/**
 * Kernel HTTP requests keep the test execution as their W3C parent and name the RPC call that issued them in
 * `tracestate`. Attach such server spans to the call, so a trace reads test > SDK > Kernel > Next.js > backend.
 */
export function linkRpcParents(spans) {
  const known = new Map(spans.map((span) => [span.spanId, span]));
  return spans.map((span) => {
    const rpc = /(?:^|,)\s*taskmigo=([0-9a-f]{16})/.exec(span.traceState ?? "")?.[1];
    const remoteParent = known.get(span.parentSpanId)?.resource["service.name"];
    const direct = remoteParent === undefined || remoteParent === "playwright";
    return direct && known.get(rpc)?.traceId === span.traceId ? { ...span, parentSpanId: rpc } : span;
  });
}

/** Reads OTLP/JSON log lines into plain records. */
export function readLogs(text) {
  const records = [];
  for (const line of text.split("\n")) {
    if (!line.trim()) continue;
    let request;
    try {
      request = JSON.parse(line);
    } catch {
      continue;
    }
    for (const resourceLogs of request.resourceLogs ?? []) {
      const resource = decodeAttributes(resourceLogs.resource?.attributes);
      for (const scopeLogs of resourceLogs.scopeLogs ?? []) {
        for (const record of scopeLogs.logRecords ?? []) {
          records.push({
            traceId: record.traceId || undefined,
            spanId: record.spanId || undefined,
            time: Number(BigInt(record.timeUnixNano ?? "0") / 1000000n),
            severity: record.severityText ?? "",
            body: decodeValue(record.body),
            attributes: decodeAttributes(record.attributes),
            resource,
          });
        }
      }
    }
  }
  return records;
}

/** Bounds one telemetry file; a larger one is cut and reported as truncated. */
export const maxTelemetryBytes = 128 * 1024 * 1024;

/**
 * Loads every capture source: the Collector writes `traces.jsonl` and `logs.jsonl`, the reporter and the browser
 * fixture write their own `traces.*.jsonl` and `logs.*.jsonl`, so copying one never replaces another.
 */
export function loadTelemetry(directory) {
  const telemetry = join(directory, "telemetry");
  const truncated = [];
  let names = [];
  try {
    names = readdirSync(telemetry).sort();
  } catch {
    // No capture at all: the manifest reports it.
  }
  // #640: Include the Collector's timestamped rotated chunks as well as the active file.
  const rotation = String.raw`-\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}\.\d{3}`;
  const load = (signal, read) =>
    names
      .filter((name) => new RegExp(`^${signal}(\\..+|${rotation})?\\.jsonl$`).test(name))
      .flatMap((name) => {
        const path = join(telemetry, name);
        if (statSync(path).size > maxTelemetryBytes) truncated.push(name);
        return read(readFileSync(path).subarray(0, maxTelemetryBytes).toString("utf8"));
      });
  const spans = new Map(load("traces", readSpans).map((span) => [`${span.traceId}/${span.spanId}`, span]));
  return { spans: linkRpcParents([...spans.values()]), logs: load("logs", readLogs), truncated };
}
