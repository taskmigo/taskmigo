const outcomes = ["expected", "flaky", "unexpected", "skipped"];

function collect(suite, scenarios, parentFile) {
  const file = suite.file || parentFile;
  for (const spec of suite.specs ?? []) {
    for (const test of spec.tests ?? []) {
      scenarios.push({ file: spec.file || file, status: test.status, project: test.projectName });
    }
  }
  for (const child of suite.suites ?? []) collect(child, scenarios, file);
}

function displayName(value) {
  return value.replaceAll("-", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function safeLabel(value) {
  return String(value).replace(/[&<>|@`*_[\]\\\r\n]/g, (character) => "&#" + character.charCodeAt(0) + ";");
}

function total(counts) {
  return outcomes.reduce((sum, key) => sum + counts[key], 0);
}

function emptyCounts() {
  return { expected: 0, flaky: 0, unexpected: 0, skipped: 0 };
}

function row(label, counts) {
  return (
    "| " +
    [label, counts.expected + "/" + total(counts), counts.flaky, counts.unexpected, counts.skipped].join(" | ") +
    " |"
  );
}

export function renderTestSummary(report) {
  const stats = report.stats;
  if (!stats || !outcomes.every((key) => Number.isSafeInteger(stats[key]) && stats[key] >= 0)) {
    throw new Error("Invalid native Playwright report statistics.");
  }

  const scenarios = [];
  for (const suite of report.suites ?? []) collect(suite, scenarios);
  const observed = emptyCounts();
  const features = new Map();

  for (const scenario of scenarios) {
    if (!outcomes.includes(scenario.status)) throw new Error("Unsupported native Playwright outcome.");
    const path = String(scenario.file ?? "")
      .replaceAll("\\", "/")
      .replace(/^tests\//, "");
    const feature = path.includes("/") ? path.split("/")[0] : "other";
    const counts = features.get(feature) ?? emptyCounts();
    counts[scenario.status] += 1;
    observed[scenario.status] += 1;
    features.set(feature, counts);
  }

  if (outcomes.some((key) => observed[key] !== stats[key])) {
    throw new Error("Native Playwright outcomes do not match the reported statistics.");
  }

  const projects = [...new Set(scenarios.map(({ project }) => project).filter(Boolean))];
  const metadata = [
    "**" + stats.expected + "/" + total(stats) + " passed**",
    Number.isFinite(stats.duration) ? (stats.duration / 1000).toFixed(1) + "s" : "",
    projects.map((project) => safeLabel(displayName(project))).join(", "),
  ].filter(Boolean);
  const rows = [...features]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([feature, counts]) => {
      return row(safeLabel(displayName(feature)), counts);
    });

  return [
    metadata.join(" · "),
    "",
    "| Feature | Passed | Flaky | Failed | Skipped |",
    "| --- | ---: | ---: | ---: | ---: |",
    ...rows,
    row("**Total**", stats),
  ].join("\n");
}

export function testCommitStatus(jobStatus, browserOutcome, report) {
  if (!report || !["success", "failure"].includes(browserOutcome)) {
    return { state: "error", description: "Browser E2E not completed or report unavailable" };
  }

  const stats = report.stats;
  const description =
    stats.expected +
    "/" +
    total(stats) +
    " passed · " +
    stats.flaky +
    " flaky · " +
    stats.unexpected +
    " failed · " +
    stats.skipped +
    " skipped";
  const passed =
    jobStatus === "success" &&
    browserOutcome === "success" &&
    stats.expected > 0 &&
    stats.flaky === 0 &&
    stats.unexpected === 0;

  return { state: passed ? "success" : "failure", description };
}
