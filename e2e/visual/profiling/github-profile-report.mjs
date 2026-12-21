import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { componentStats } from "./render-viewer.mjs";

function cell(value) {
  return String(value)
    .replace(/[\r\n]+/g, " ")
    .slice(0, 160)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll("|", "&#124;")
    .replaceAll("@", "&#64;")
    .replaceAll("[", "&#91;")
    .replaceAll("]", "&#93;");
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

function timingTable(title, report) {
  return [
    "<details>",
    "<summary>" + title + "</summary>",
    "",
    "| Flow | Action | Before ms | After ms | Change |",
    "|---|---|---:|---:|---:|",
    ...report.rows.map((row) =>
      [
        "",
        cell(row.scenario),
        cell(row.step),
        row.baseMedianMs.toFixed(1),
        row.headMedianMs.toFixed(1),
        row.deltaPercent.toFixed(1) + "%",
        "",
      ].join(" | "),
    ),
    "",
    "</details>",
    "",
  ];
}

// The duration residual is a ranking heuristic, not measured exclusive render time.
// Keep raw inclusive observations in the original reports.
export function residualCandidates(events) {
  const items = new Map();
  for (const event of events) {
    if (event.kind !== "commit") continue;
    const tree = event.tree;
    const children = new Array(tree.length).fill(0);
    const stack = [];
    for (const [index, fiber] of tree.entries()) {
      while (stack.length && tree[stack.at(-1)].depth >= fiber.depth) stack.pop();
      const parent = stack.at(-1);
      if (parent !== undefined && tree[parent].depth + 1 === fiber.depth) {
        children[parent] += Math.max(0, fiber.actualDuration ?? 0);
      }
      stack.push(index);
    }
    for (const [index, fiber] of tree.entries()) {
      const change = fiber.changeDescription;
      const duration = Math.max(0, (fiber.actualDuration ?? 0) - children[index]);
      if (
        duration <= 0.00001 ||
        fiber.name === "Anonymous" ||
        !change ||
        change.isFirstMount ||
        !change.parent ||
        change.props?.length !== 0 ||
        change.state ||
        change.context ||
        change.hooks.length
      ) {
        continue;
      }
      const key = JSON.stringify([fiber.name, fiber.ownerName ?? null]);
      const item = items.get(key) ?? { name: fiber.name, owners: fiber.ownerName ?? "", count: 0, duration: 0 };
      item.count++;
      item.duration += duration;
      items.set(key, item);
    }
  }
  return items;
}

// Render activity of the first retained sample of each action: which components render most.
export function renderActivity(reports) {
  const seen = new Set();
  const rows = [];
  for (const report of reports) {
    if (report.repeat !== 1) continue;
    for (const step of report.steps) {
      const key = JSON.stringify([report.scenario, step.name]);
      if (seen.has(key) || !step.scanEvents) continue;
      seen.add(key);
      const commits = step.scanEvents.filter((event) => event.kind === "commit").length;
      rows.push({
        action: step.name,
        commits,
        top: componentStats(step.scanEvents, { applicationOnly: true }).slice(0, 3),
      });
    }
  }
  return rows;
}

export function scanCandidates(reports) {
  const groups = new Map();
  for (const report of reports) {
    if (!report.success || report.mode !== "scan") throw new Error("Invalid scan report");
    if (report.repeat === 0) continue;
    for (const step of report.steps) {
      if (!step.scanSummary || step.scanSummary.truncated) throw new Error("Incomplete scan evidence");
      const key = JSON.stringify([report.scenario, step.name]);
      const group = groups.get(key) ?? new Map();
      if (group.has(report.repeat)) throw new Error("Duplicate scan sample");
      group.set(report.repeat, residualCandidates(step.scanEvents));
      groups.set(key, group);
    }
  }
  return [...groups].map(([key, samples]) => {
    const [scenario, action] = JSON.parse(key);
    if (samples.size !== 3 || ![1, 2, 3].every((repeat) => samples.has(repeat))) {
      throw new Error("Expected three retained scan samples");
    }
    const summaries = [...samples.values()];
    const names = new Set(summaries.flatMap((summary) => [...summary.keys()]));
    const candidates = [...names]
      .map((key) => {
        const [name, owner] = JSON.parse(key);
        const observations = summaries.map((summary) => summary.get(key));
        return {
          name,
          count: median(observations.map((item) => item?.count ?? 0)),
          duration: median(observations.map((item) => item?.duration ?? 0)),
          owners: owner ?? "",
        };
      })
      .filter((item) => item.count > 0 && item.duration > 0)
      .sort((a, b) => b.duration - a.duration || b.count - a.count || a.name.localeCompare(b.name))
      .slice(0, 3);
    return { scenario, action, candidates };
  });
}

function candidateRow(flow, item) {
  return [
    "",
    cell(flow.action),
    cell(item.name),
    cell(item.owners || "Unknown"),
    item.count,
    item.duration.toFixed(1),
    "",
  ].join(" | ");
}

export function buildGitHubReport({ status, revision, base, comparison, overhead, scanReports }) {
  const lines = ["## Client performance review", "", "**Head:** " + cell(revision) + " · **Base:** " + cell(base), ""];
  if (status !== "success" || !comparison || !overhead || !scanReports?.length) {
    return [
      ...lines,
      "**Evidence incomplete — no performance conclusion.**",
      "",
      "Check the failed workflow step and any partial artifact. A missing report is not a passing result.",
      "",
    ].join("\n");
  }
  const flows = scanCandidates(scanReports);
  const keys = new Set(flows.map((flow) => JSON.stringify([flow.scenario, flow.action])));
  if (
    keys.size !== comparison.rows.length ||
    comparison.rows.some((row) => !keys.has(JSON.stringify([row.scenario, row.step])))
  ) {
    throw new Error("Scan and benchmark action inventories differ");
  }
  const findings = flows
    .flatMap((flow) => flow.candidates.map((item) => ({ flow, item })))
    .sort((a, b) => b.item.duration - a.item.duration || b.item.count - a.item.count);
  lines.push(
    "**Evidence collected successfully. Performance regression verdict: not established.**",
    "",
    String(flows.length) + " measured actions · three retained samples per mode · exploratory comparison",
    "",
    "### Where to investigate first",
    "",
  );
  if (findings.length === 0) {
    lines.push(
      "No named parent-only candidates with positive estimated residual work were observed. This does not prove all renders are necessary.",
      "",
    );
  } else {
    const selected = new Set();
    for (const { flow, item } of findings) {
      if (selected.size === 3) break;
      const key = JSON.stringify([flow.scenario, flow.action]);
      if (selected.has(key)) continue;
      selected.add(key);
      lines.push(
        "- **" +
          cell(flow.action) +
          " — " +
          cell(item.name) +
          ":** " +
          item.count +
          " median parent-only observations; " +
          item.duration.toFixed(1) +
          " ms estimated residual work. Inspect the owner (" +
          cell(item.owners || "unknown") +
          ") and update boundary; confirm actual render work before changing code.",
      );
    }
    lines.push("");
  }
  lines.push(
    "Why flagged: parent updated with no recorded prop, state, hook or context change. Ranking subtracts immediate child duration from inclusive duration and clamps at zero. This is an estimated residual, not measured self-time; timings may overlap or be stale. Anonymous fibers and zero-residual ancestors are omitted from this shortlist, not from raw evidence.",
    "",
    "### Render activity per action",
    "",
    "| Action | Commits | Most rendered components (renders, parent-only) |",
    "|---|---:|---|",
    ...renderActivity(scanReports).map(
      (row) =>
        "| " +
        cell(row.action) +
        " | " +
        row.commits +
        " | " +
        (row.top.map((item) => cell(item.name) + " (" + item.renders + ", " + item.parentOnly + ")").join("; ") ||
          "none") +
        " |",
    ),
    "",
    "Counts come from one retained React Scan sample. Open `render-viewer.html` in the artifact for the per-commit component tree and render reasons.",
    "",
    "### What changed in production?",
    "",
    "| Action | Base ms | Head ms | Observed change |",
    "|---|---:|---:|---:|",
    ...[...comparison.rows]
      .sort((a, b) => Math.abs(b.deltaPercent) - Math.abs(a.deltaPercent))
      .slice(0, 3)
      .map((row) =>
        [
          "",
          cell(row.step),
          row.baseMedianMs.toFixed(1),
          row.headMedianMs.toFixed(1),
          row.deltaPercent.toFixed(1) + "%",
          "",
        ].join(" | "),
      ),
    "",
    "Largest observed timing differences, not confirmed regressions or improvements. Timings include browser automation, assertions and settling. Runner noise applies.",
    "",
    "<details>",
    "<summary>Top three named candidates per action</summary>",
    "",
    "| Action | Component | Owner(s) | Median observations | Estimated residual ms |",
    "|---|---|---|---:|---:|",
    ...flows.flatMap((flow) =>
      flow.candidates.length
        ? flow.candidates.map((item) => candidateRow(flow, item))
        : ["| " + cell(flow.action) + " | None with positive median | — | 0 | 0 |"],
    ),
    "",
    "</details>",
    "",
    ...timingTable("All production timings", comparison),
    ...timingTable("Native capture overhead", overhead.native),
    ...timingTable("React Scan Lite overhead", overhead.scan),
    "Full JSON/HTML and Chrome traces contain render reasons, hook availability and component identities. No automatic performance threshold is applied.",
    "",
  );
  return lines.join("\n");
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const root = process.argv[2];
  const status = process.env.PROFILE_STATUS ?? "unknown";
  const data = {
    status,
    revision: process.env.RENDER_PROFILE_REVISION ?? "unknown",
    base: process.env.RENDER_PROFILE_BASE ?? "unknown",
  };
  if (status === "success") {
    data.comparison = JSON.parse(readFileSync(join(root, "comparison.json"), "utf8"));
    data.overhead = JSON.parse(readFileSync(join(root, "overhead.json"), "utf8"));
    const directory = join(root, "head", "scan");
    data.scanReports = readdirSync(directory, { recursive: true })
      .filter((path) => path.endsWith("render-profile.json"))
      .map((path) => JSON.parse(readFileSync(join(directory, path), "utf8")));
  }
  writeFileSync(join(root, "github-report.md"), buildGitHubReport(data));
}
