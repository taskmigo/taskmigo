import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { componentStats } from "./render-viewer.mjs";

function cell(value) {
  return String(value)
    .replace(/[\r\n]+/g, " ")
    .slice(0, 120)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll("|", "&#124;")
    .replaceAll("@", "&#64;")
    .replaceAll("[", "&#91;")
    .replaceAll("]", "&#93;");
}

export function readCaptures(root) {
  return readdirSync(root, { recursive: true })
    .filter((path) => path.endsWith("render-profile.json"))
    .map((path) => JSON.parse(readFileSync(join(root, path), "utf8")));
}

// One row per test; scan events are commit events captured across every page navigation.
export function summarizeSystem(captures) {
  const rows = captures.map((capture) => {
    const commits = capture.scanEvents.filter((event) => event.kind === "commit");
    const stats = componentStats(commits, { applicationOnly: true });
    return {
      title: capture.title,
      commits: commits.length,
      truncated: capture.truncated,
      renders: stats.reduce((sum, item) => sum + item.renders, 0),
      parentOnly: stats.reduce((sum, item) => sum + item.parentOnly, 0),
      longTaskMs: capture.pages.reduce((sum, page) => sum + page.longTaskMs, 0),
      top: stats.slice(0, 3),
    };
  });
  const totals = new Map();
  for (const capture of captures) {
    for (const item of componentStats(
      capture.scanEvents.filter((event) => event.kind === "commit"),
      { applicationOnly: true },
    )) {
      const total = totals.get(item.name) ?? { name: item.name, renders: 0, parentOnly: 0, durationMs: 0 };
      total.renders += item.renders;
      total.parentOnly += item.parentOnly;
      total.durationMs += item.durationMs;
      totals.set(item.name, total);
    }
  }
  const components = [...totals.values()].sort(
    (a, b) => b.parentOnly - a.parentOnly || b.renders - a.renders || a.name.localeCompare(b.name),
  );
  return { rows, components };
}

export function buildSystemReport(captures) {
  if (captures.length === 0) {
    return "## System render profile\n\n**No render captures found — no conclusion.** Check the failed workflow step.\n";
  }
  const { rows, components } = summarizeSystem(captures);
  const incomplete = rows.filter((row) => row.truncated || row.commits === 0);
  const lines = [
    "## System render profile",
    "",
    String(rows.length) +
      " tests across the existing visual screens · development client with React Scan Lite · exploratory",
    "",
    incomplete.length
      ? "**" + incomplete.length + " capture(s) are empty or truncated; counts for those tests are lower bounds.**"
      : "All captures complete.",
    "",
    "### Components with the most parent-only renders across the system",
    "",
    "| Component | Parent-only renders | Total renders | Inclusive ms (overlaps descendants) |",
    "|---|---:|---:|---:|",
    ...components
      .slice(0, 10)
      .map(
        (item) =>
          "| " +
          cell(item.name) +
          " | " +
          item.parentOnly +
          " | " +
          item.renders +
          " | " +
          item.durationMs.toFixed(1) +
          " |",
      ),
    "",
    "Parent-only means the parent updated with no recorded prop, state, hook or context change: an investigation candidate, not proof of waste.",
    "",
    "<details>",
    "<summary>Per-test render activity</summary>",
    "",
    "| Test | Commits | Renders | Parent-only | Long task ms | Most rendered |",
    "|---|---:|---:|---:|---:|---|",
    ...rows.map(
      (row) =>
        "| " +
        cell(row.title) +
        " | " +
        row.commits +
        " | " +
        row.renders +
        " | " +
        row.parentOnly +
        " | " +
        row.longTaskMs.toFixed(0) +
        " | " +
        (row.top.map((item) => cell(item.name) + " " + item.renders).join("; ") || "none") +
        " |",
    ),
    "",
    "</details>",
    "",
  ];
  return lines.join("\n");
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const root = process.argv[2];
  writeFileSync(join(root, "system-report.md"), buildSystemReport(readCaptures(root)));
}
