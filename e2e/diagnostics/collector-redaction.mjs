// Writes the redaction processors of the Collector from the shared rules: node diagnostics/collector-redaction.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import rules from "../../client/packages/foundation/src/node/redaction-rules.json" with { type: "json" };

export const collectorFile = new URL("../../deploy/diagnostics/collector.yaml", import.meta.url);

const start =
  "  # Generated from the shared redaction rules by e2e/diagnostics/collector-redaction.mjs. Do not edit.\n";
const end = "  # End of the generated redaction.\n";

// The same on every span of a service.
const repeatedAttributes = ["jdbc.datasource.driver", "jdbc.datasource.name", "jdbc.datasource.pool", "peer.service"];

/** The Collector expands `$`, so a literal one is doubled. */
const quoted = (text) => JSON.stringify(text.replaceAll("$", "$$$$"));

function statements(indent, targets) {
  return [...rules.telemetry.text, ...rules.text].flatMap(({ pattern, replacement }) =>
    targets.map((target) => {
      const call = target === "body" ? "replace_pattern(body, " : `replace_all_patterns(${target}, "value", `;
      return `${indent}- >-\n${indent}  ${call}${quoted(pattern)}, ${quoted(replacement)})\n`;
    }),
  );
}

export function collectorRedaction() {
  const removed = [...rules.telemetry.removedAttributes, ...repeatedAttributes]
    .map((key) => `      - key: ${key}\n        action: delete\n`)
    .join("");
  const scrub = (targets) => statements("          ", targets).join("");
  return `${start}  attributes/redact:
    actions:
${removed}  transform/scrub:
    error_mode: ignore
    trace_statements:
      - context: span
        statements:
          # Bound values are never recorded; this drops literals a query was built with.
          - replace_pattern(attributes["jdbc.query[0]"], "'(?:[^']|'')*'", "?")
${scrub(["attributes"])}      - context: spanevent
        statements:
${scrub(["attributes"])}    log_statements:
      - context: log
        statements:
${scrub(["body", "attributes"])}${end}`;
}

export function withRedaction(configuration) {
  const from = configuration.indexOf(start);
  const to = configuration.indexOf(end);
  if (from === -1 || to === -1) throw new Error("The generated section is missing");
  return configuration.slice(0, from) + collectorRedaction() + configuration.slice(to + end.length);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  writeFileSync(collectorFile, withRedaction(readFileSync(collectorFile, "utf8")));
}
