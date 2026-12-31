/** What a person or a Coding Agent reads: the counts, the gaps and the diagnostics. */
import { relative, sep } from "node:path";

import { scanRequirements } from "./requirement-identity.mjs";
import { risks } from "./test-case-parser.mjs";

export function summary(catalogues, documents = {}, root = process.cwd()) {
  const rows = catalogues.map(({ name, cases }) => {
    const missing = cases.filter((item) => !item.automated);
    return [
      name,
      cases.length,
      cases.length - missing.length,
      ...risks.map((risk) => missing.filter((item) => item.risk === risk).length),
    ];
  });
  const total = rows.reduce((sum, row) => sum.map((value, index) => value + (row[index + 1] ?? 0)), [0, 0, 0, 0, 0]);
  const table = [
    ["Capability", "Cases", "Automated", "Missing: high", "Missing: medium", "Missing: low"],
    ["---", "---:", "---:", "---:", "---:", "---:"],
    ...rows,
    ["**Total**", ...total],
  ];
  const output = table.map((row) => "| " + row.join(" | ") + " |").join("\n");
  if (Object.keys(documents).length === 0) return output;

  const covered = new Set(catalogues.flatMap(({ cases }) => cases.flatMap((item) => item.requirements)));
  const active = scanRequirements(documents).owners;
  const uncovered = [...active.keys()].filter((id) => !covered.has(id)).sort();
  const lines = uncovered.length
    ? uncovered.map((id) => {
        const [file, line] = /^(.*):(\d+)$/.exec(active.get(id))?.slice(1) ?? [active.get(id), "1"];
        return `- ${id} (${relative(root, file).split(sep).join("/")}:${line})`;
      })
    : ["- None"];
  return `${output}\n\n### Active requirements without cases\n\n${lines.join("\n")}`;
}

export function gaps(catalogues) {
  return risks
    .flatMap((risk) =>
      catalogues.flatMap(({ name, cases }) =>
        cases
          .filter((item) => !item.automated && item.risk === risk)
          .map((item) => `- ${risk}, ${item.layer}: ${name}, ${item.rule}: ${item.title}`),
      ),
    )
    .join("\n");
}

export function compareDiagnostics(left, right) {
  return (
    left.file.localeCompare(right.file) ||
    (left.line ?? 0) - (right.line ?? 0) ||
    left.code.localeCompare(right.code) ||
    JSON.stringify(left).localeCompare(JSON.stringify(right))
  );
}

/** One block for a person or a Coding Agent: what is wrong, where, and what to do about it. */
export function describeDiagnostic(item) {
  const fingerprints = item.code === "TC_OUTDATED";
  const fields = [
    ["Test Case", item.id],
    ["Implementation", item.test],
    ["Location", item.line ? `${item.file}:${item.line}` : item.file],
    ["Requirement", item.requirement],
    ["Field", item.field],
    [fingerprints ? "Expected fingerprint" : "Expected", item.expected],
    [fingerprints ? "Declared fingerprint" : "Actual", item.actual],
  ]
    .filter(([, value]) => value !== undefined)
    .map(([label, value]) => `  ${label}: ${typeof value === "string" ? value : JSON.stringify(value)}`);
  return [item.code, ...fields, ...(item.hint ? [`  ${item.hint}`] : [])].join("\n");
}
