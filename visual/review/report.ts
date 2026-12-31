import assert from "node:assert/strict";
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { stripVTControlCharacters } from "node:util";

import type { JSONReport, JSONReportSuite, JSONReportTestResult } from "@playwright/test/reporter";

import { isLosslessWebp } from "./lossless-webp.ts";
import { buildSections, loadSectionManifest, type Section, type Status } from "./sections.ts";

type ImageKind = "actual" | "expected" | "diff";
type Images = Partial<Record<ImageKind, string>>;

/** One screenshot of the review, with the published paths of its pictures. */
interface Screenshot {
  key: string;
  images: Images;
  status: Status;
  changedPixels?: number;
  candidate?: string;
  highlighted?: string;
}

type Description = ReturnType<typeof describeKey>;
type Row = Screenshot & Description;

interface CaptureFailure {
  title: string;
  kind: string;
  location: string;
  projects: string[];
}

type TestCount = "expected" | "unexpected" | "skipped" | "flaky";

type CaptureDiagnostics =
  | { state: "not run" | "missing" | "unreadable"; failures: CaptureFailure[] }
  | { state: "available"; counts: Record<TestCount, number>; globalErrors: number; failures: CaptureFailure[] };

export interface ReviewMetadata {
  captured: number;
  capture: string;
  comparison: string;
  comparisonComplete: boolean;
  captureDiagnostics: CaptureDiagnostics;
  stats: JSONReport["stats"] | null;
  inventory: Screenshot[];
  sections: Section[];
}

/** Writes the address of a published page, or of one screenshot in it. */
type Link = (path: string, variant?: string) => string;

const imagePath = /^(?:screens|components)\/[a-z0-9-]+\/[a-z0-9-]+-(?:actual|expected|diff)\.webp$/;

const screenUrls = new Map([
  ["home", "/"],
  ["account", "/overview"],
  ["login", "/login"],
  ["workspace", "/overview"],
  // Historical snapshot keys retain the approved Before images across the terminology change.
  ["work-items", "/org/[organizationKey]/tickets"],
  ["ticket-query-completion", "/org/[organizationKey]/tickets"],
  ["ticket-query-analysis", "/org/[organizationKey]/tickets"],
  ["ticket-query-invalid", "/org/[organizationKey]/tickets"],
  ["create-work-item", "/org/[organizationKey]/tickets/new"],
  ["settings", "/instance/settings"],
  ["ticket-filter-basic", "/org/[organizationKey]/tickets"],
  ["ticket-sort", "/org/[organizationKey]/tickets"],
  ["ticket-columns", "/org/[organizationKey]/tickets"],
  ["ticket-template-builder", "/org/[organizationKey]/ticket-types/[ticketTypeId]"],
  ["ticket-template-confirmation", "/org/[organizationKey]/ticket-types/[ticketTypeId]"],
  ["ticket-template-detail", "/org/[organizationKey]/ticket-types/[ticketTypeId]"],
  ["ticket-template-field-properties", "/org/[organizationKey]/ticket-types/[ticketTypeId]"],
  ["projects", "/org/[organizationKey]/projects"],
  ["project-create", "/org/[organizationKey]/projects"],
  ["project-members", "/org/[organizationKey]/project/[projectKey]/members"],
  ["project-person", "/org/[organizationKey]/project/[projectKey]/members/[userId]"],
  ["project-person-representations", "/org/[organizationKey]/project/[projectKey]/members/[userId]"],
  ["project-switcher", "/org/[organizationKey]/project/[projectKey]/members/[userId]"],
  ["project-settings", "/org/[organizationKey]/project/[projectKey]/settings"],
  ["people", "/instance/users"],
  ["people-filter", "/instance/users"],
  ["people-selection", "/instance/users"],
  ["people-sort", "/instance/users"],
  ["people-columns", "/instance/users"],
  ["people-query-completion", "/instance/users"],
  ["people-query-analysis", "/instance/users"],
  ["people-query-invalid", "/instance/users"],
  ["people-delete-confirmation", "/instance/users"],
  ["person-create", "/instance/users/new"],
  ["person-assignment-picker", "/instance/users/new"],
  ["ticket-type-selection", "/org/[organizationKey]/tickets/new"],
  ["ticket-detail", "/org/[organizationKey]/tickets/[ticketId]"],
  ["ticket-edit", "/org/[organizationKey]/tickets/[ticketId]"],
  ["markdown-slash-menu", "/org/[organizationKey]/tickets/new"],
  ["ticket-types", "/org/[organizationKey]/ticket-types"],
  ["ticket-fields", "/org/[organizationKey]/ticket-fields"],
  ["ticket-field-create", "/org/[organizationKey]/ticket-fields"],
  ["ticket-field-detail", "/org/[organizationKey]/ticket-fields/[fieldId]"],
  ["ticket-field-archive-confirmation", "/org/[organizationKey]/ticket-fields/[fieldId]"],
  ["ticket-field-archived", "/org/[organizationKey]/ticket-fields/[fieldId]"],
  ["ticket-type-create", "/org/[organizationKey]/ticket-types"],
  ["ticket-type-retire-confirmation", "/org/[organizationKey]/ticket-types/[ticketTypeId]"],
  ["ticket-type-appearance", "/org/[organizationKey]/ticket-types/[ticketTypeId]"],
  ["ticket-type-color-picker", "/org/[organizationKey]/ticket-types/[ticketTypeId]"],
]);

const viewports = [
  ["desktop", "Desktop"],
  ["large-desktop", "Large desktop"],
  ["tablet-landscape", "Tablet landscape"],
  ["tablet-portrait", "Tablet portrait"],
  ["mobile", "Mobile"],
] as const;
const snapshotKey = /^(?:screens|components)\/[a-z0-9-]+\/[a-z0-9-]+$/;
const themes = ["light", "dark"] as const;
const stateLabels = new Map([
  ["ticket-filter-basic", "Basic filter"],
  ["ticket-sort", "Sort"],
  ["ticket-columns", "Visible columns"],
  ["ticket-template-builder", "Template builder"],
  ["ticket-template-confirmation", "Confirm template changes"],
  ["ticket-template-detail", "Template detail"],
  ["ticket-template-field-properties", "Template field properties"],
  ["project-create", "Create project"],
  ["project-person-representations", "Representations in view"],
  ["project-switcher", "Switcher open"],
  ["people-filter", "Basic filter"],
  ["people-selection", "Rows selected"],
  ["people-sort", "Sort"],
  ["people-columns", "Visible columns"],
  ["people-query-completion", "Operator autocomplete"],
  ["people-query-analysis", "Validated query and logical tree"],
  ["people-query-invalid", "Invalid query diagnostics"],
  ["people-delete-confirmation", "Confirm deletion"],
  ["person-assignment-picker", "Group and Role picker"],
  ["ticket-query-completion", "Operator autocomplete"],
  ["ticket-query-analysis", "Validated query and logical tree"],
  ["ticket-query-invalid", "Invalid query diagnostics"],
  ["ticket-type-selection", "Type selector open"],
  ["ticket-edit", "Edit ticket"],
  ["markdown-slash-menu", "Markdown slash commands"],
  ["ticket-type-create", "Create ticket type"],
  ["ticket-field-create", "Create ticket field"],
  ["ticket-field-detail", "Ticket field properties"],
  ["ticket-field-archive-confirmation", "Confirm archive"],
  ["ticket-field-archived", "Archived ticket field"],
  ["ticket-type-retire-confirmation", "Confirm retirement"],
  ["ticket-type-appearance", "Appearance"],
  ["ticket-type-color-picker", "Color picker open"],
]);

// The review inventory includes planned screens even if a test stops before its first screenshot.
// Keep this list aligned with the specs in screens/; actual candidate and canonical paths are also included.
export function plannedScreens() {
  const result: string[] = [];
  const add = (screen: string, variants: string[]) => {
    for (const variant of variants) result.push("screens/" + screen + "/" + variant);
  };
  const light = viewports.map(([name]) => name + "-light");
  const both = viewports.flatMap(([name]) => themes.map((theme) => name + "-" + theme));
  const compact = both.filter((variant) => /^(?:tablet-portrait|mobile)-/.test(variant));
  for (const screen of screenUrls.keys()) {
    // The template field editor opens inline on wide viewports; its own capture exists only on compact ones.
    add(screen, screen === "ticket-template-field-properties" ? compact : both);
  }
  add(
    "login",
    light.map((variant) => variant + "-error"),
  );
  add(
    "work-items",
    light.flatMap((variant) => [variant + "-empty", variant + "-error"]),
  );
  add(
    "workspace",
    light.map((variant) => variant + "-account-menu"),
  );
  add("workspace", ["mobile-light-navigation"]);
  add(
    "people",
    light.map((variant) => variant + "-empty"),
  );
  add(
    "person-create",
    light.map((variant) => variant + "-error"),
  );
  for (const variant of both) {
    result.push("components/markdown-content/" + variant, "components/markdown-editor/" + variant);
  }
  return result;
}

function describeKey(key: string) {
  assert(snapshotKey.test(key), "Invalid snapshot key: " + key);
  const [group = "", screen = "", variant = ""] = key.split("/");
  const url = group === "screens" ? (screenUrls.get(screen) ?? group + "/" + screen) : group + "/" + screen;
  const match = variant.match(
    /^(large-desktop|tablet-landscape|tablet-portrait|desktop|mobile)-(light|dark)(?:-([a-z0-9-]+))?$/,
  );
  const state = match?.[3] ?? "default";
  const label = state === "default" ? (stateLabels.get(screen) ?? "Default") : state.replaceAll("-", " ");
  return {
    group,
    screen,
    variant,
    url,
    label,
    viewport: match?.[1],
    theme: match?.[2],
    page: "reviews/" + group + "/" + screen + "/" + state + ".md",
  };
}

function imageExtension(bytes: Buffer, kind: ImageKind) {
  assert(bytes.length <= 10 * 1024 * 1024, "Comparison image exceeds size limit");
  if (isLosslessWebp(bytes)) return "webp";
  // Playwright emits PNG diffs even when the snapshot filename ends in .webp.
  if (
    kind === "diff" &&
    bytes.length >= 45 &&
    bytes.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex")) &&
    bytes.readUInt32BE(8) === 13 &&
    bytes.toString("ascii", 12, 16) === "IHDR" &&
    bytes.readUInt32BE(bytes.length - 12) === 0 &&
    bytes.toString("ascii", bytes.length - 8, bytes.length - 4) === "IEND"
  ) {
    return "png";
  }
  throw new Error("Invalid comparison image format: " + kind);
}

function files(root: string) {
  if (!existsSync(root)) return [];
  return readdirSync(root, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name))
    .sort();
}

function comparisonErrors(report: Partial<JSONReport>) {
  const errors: string[] = [];
  function visit(suite: JSONReportSuite) {
    for (const spec of suite.specs ?? []) {
      for (const test of spec.tests ?? []) {
        for (const result of test.results ?? []) {
          for (const error of result.errors ?? []) {
            errors.push(error.message ?? "");
          }
        }
      }
    }
    for (const child of suite.suites ?? []) visit(child);
  }
  for (const suite of report.suites ?? []) visit(suite);
  return errors;
}

// Publish only bounded test identifiers and known diagnostic categories, never raw assertion values or logs.
function safeLabel(value: unknown) {
  return stripVTControlCharacters(String(value ?? "Unknown"))
    .replace(/[\r\n\t]/g, " ")
    .slice(0, 180)
    .replace(/[&<>\[\]|*_`]/g, (character) => "&#" + character.charCodeAt(0) + ";");
}

function failureKind(result: Partial<JSONReportTestResult>, message = "") {
  const assertion = /expect\([^\r\n]*?\)\.(to[A-Za-z]+)\([^ \r\n]*\) failed/.exec(stripVTControlCharacters(message));
  if (assertion) return "Assertion failed: " + assertion[1];
  if (result.status === "timedOut") return "Test timed out";
  if (result.status === "interrupted") return "Test interrupted";
  return "Test failed";
}

function captureDiagnostics(evidence: string, capture: string): CaptureDiagnostics {
  if (!["success", "failure", "cancelled"].includes(capture)) return { state: "not run", failures: [] };
  const path = join(evidence, "capture-report.json");
  if (!existsSync(path)) return { state: "missing", failures: [] };
  try {
    const report: JSONReport = JSON.parse(readFileSync(path, "utf8"));
    if (!Array.isArray(report.suites) || !report.stats) throw new Error("Invalid capture report");
    const counts = { expected: 0, unexpected: 0, skipped: 0, flaky: 0 };
    for (const key of ["expected", "unexpected", "skipped", "flaky"] as const) {
      const value = report.stats[key];
      if (!Number.isSafeInteger(value) || value < 0) throw new Error("Invalid capture test count");
      counts[key] = value;
    }
    const groups = new Map<string, Omit<CaptureFailure, "projects"> & { projects: Set<string> }>();
    function visit(suite: JSONReportSuite) {
      for (const spec of suite.specs ?? []) {
        for (const test of spec.tests ?? []) {
          if (test.status !== "unexpected") continue;
          const result = (test.results ?? []).at(-1);
          const error = result?.errors?.[0];
          const kind = failureKind(result ?? {}, error?.message);
          const title = safeLabel(spec.title);
          const file =
            typeof spec.file === "string" && /^[a-zA-Z0-9_./-]+\.spec\.[cm]?[jt]sx?$/.test(spec.file)
              ? spec.file
              : "unknown source";
          const line = error?.location?.line ?? spec.line;
          const location = file + (Number.isSafeInteger(line) && line > 0 ? ":" + line : "");
          const key = JSON.stringify([title, kind, location]);
          const group = groups.get(key) ?? { title, kind, location, projects: new Set() };
          group.projects.add(safeLabel(test.projectName));
          groups.set(key, group);
        }
      }
      for (const child of suite.suites ?? []) visit(child);
    }
    for (const suite of report.suites) visit(suite);
    return {
      state: "available",
      counts,
      globalErrors: Array.isArray(report.errors) ? report.errors.length : 0,
      failures: [...groups.values()].map((group) => ({ ...group, projects: [...group.projects].sort() })),
    };
  } catch {
    return { state: "unreadable", failures: [] };
  }
}

function stageExplanation(metadata: ReviewMetadata) {
  if (metadata.capture === "failure") {
    return "Capture failed. Some screenshots may have been saved before the failure; missing candidates are not visual differences.";
  }
  if (metadata.capture === "cancelled") return "Capture was cancelled; its candidate inventory may be incomplete.";
  if (metadata.capture !== "success") return "Capture did not run. Inspect the preceding setup or verification steps.";
  if (metadata.comparison === "skipped" || !metadata.comparison)
    return "Capture completed, but comparison did not run.";
  if (metadata.comparison === "cancelled") return "Capture completed, but comparison was cancelled.";
  if (metadata.comparison === "failure" && !metadata.comparisonComplete) {
    return "Comparison failed without establishing every result. Unverified candidates are not approved.";
  }
  if (metadata.comparison === "failure") return "Comparison completed with visual differences or missing baselines.";
  return "Capture and comparison completed. Review any missing candidates or new baselines separately.";
}

function captureSummary(metadata: ReviewMetadata) {
  const diagnostics = metadata.captureDiagnostics;
  const lines = [stageExplanation(metadata)];
  if (metadata.comparison === "skipped" || !metadata.comparison) {
    lines.push("Comparison did not run. No visual regression conclusion can be drawn for unverified images.");
  }
  if (diagnostics.state === "available") {
    const { counts, failures, globalErrors } = diagnostics;
    lines.push(
      "",
      "**Capture tests:** " +
        counts.expected +
        " passed · " +
        counts.unexpected +
        " failed · " +
        counts.skipped +
        " skipped · " +
        counts.flaky +
        " flaky",
    );
    if (globalErrors)
      lines.push("", "Capture report contains " + globalErrors + " global error(s); inspect the capture log.");
    if (failures.length) {
      lines.push("", "**Failed capture tests** (grouped by test and failure location):", "");
      for (const failure of failures.slice(0, 20)) {
        lines.push(
          "- " +
            failure.title +
            " — " +
            failure.kind +
            " (" +
            failure.location +
            "); projects: " +
            failure.projects.join(", "),
        );
      }
      if (failures.length > 20)
        lines.push("- Additional failures: inspect capture-report.json in the evidence artifact.");
      lines.push("", "These are test-level failures, not a proven cause for each missing screenshot.");
    }
  } else if (diagnostics.state !== "not run") {
    lines.push(
      "",
      "Capture diagnostics are " +
        diagnostics.state +
        ". Inspect the capture job log and the original evidence artifact.",
    );
  }
  return lines;
}

function screenshotExplanation(row: Screenshot, metadata: ReviewMetadata) {
  if (row.status === "Unchanged") {
    return "No visual difference. The candidate exists; the compact page intentionally omits unchanged images. Open the full evidence artifact for the original.";
  }
  if (row.status === "Missing") {
    return "No screenshot available: capture completed, but the expected candidate file is missing. Inspect the capture inventory.";
  }
  if (row.status === "Not captured") {
    if (metadata.capture === "failure")
      return "No screenshot available: capture failed and did not produce this candidate. See the failed capture tests in the overview.";
    if (metadata.capture === "cancelled")
      return "No screenshot available: capture was cancelled and this candidate was not produced.";
    return "No screenshot available: capture did not run. Inspect the preceding setup steps.";
  }
  if (row.status === "Unverified" || (row.status === "New" && !metadata.comparisonComplete)) {
    return "Candidate captured; comparison did not establish its result. This is not an approved visual result.";
  }
  return "";
}

interface ReviewOptions {
  canonical?: string | undefined;
  planned?: string[];
  capture?: string;
  comparison?: string;
  sections?: ReturnType<typeof loadSectionManifest>;
}

export function prepare(
  evidence: string,
  output: string,
  {
    canonical,
    planned = plannedScreens(),
    capture = "",
    comparison = "",
    sections = loadSectionManifest(),
  }: ReviewOptions = {},
): ReviewMetadata {
  for (const outcome of [capture, comparison]) {
    assert(["success", "failure", "skipped", "cancelled", ""].includes(outcome), "Invalid visual outcome");
  }
  mkdirSync(output, { recursive: true });
  const reportPath = join(evidence, "report.json");
  const report: Partial<JSONReport> = existsSync(reportPath) ? JSON.parse(readFileSync(reportPath, "utf8")) : {};
  const errors = comparisonErrors(report);
  const root = join(evidence, "test-results");
  const compared = new Map<string, Images>();
  for (const file of comparison === "skipped" || !comparison ? [] : files(root)) {
    const [, ...parts] = relative(root, file).split("/");
    const name = parts.join("/");
    if (!imagePath.test(name)) continue;
    const match = /-(actual|expected|diff)\.webp$/.exec(name)!;
    const kind = match[1] as ImageKind;
    const key = name.slice(0, match.index);
    const bytes = readFileSync(file);
    const extension = imageExtension(bytes, kind);
    const images = compared.get(key) ?? {};
    assert(!images[kind], "Duplicate comparison attachment: " + name);
    const published = "images/" + key + "-" + kind + "." + extension;
    compared.set(key, { ...images, [kind]: published });
    const destination = join(output, published);
    mkdirSync(dirname(destination), { recursive: true });
    copyFileSync(file, destination);
  }
  const snapshotNames = (directory: string | undefined) =>
    directory
      ? files(directory)
          .map((file) => relative(directory, file))
          .filter((name) => name.endsWith(".webp") && snapshotKey.test(name.slice(0, -5)))
          .map((name) => name.slice(0, -5))
      : [];
  const candidateRoot = join(evidence, "candidates");
  const candidates = new Set(snapshotNames(candidateRoot));
  const baselines = new Set(snapshotNames(canonical));
  const keys = [...new Set([...planned, ...baselines, ...candidates, ...compared.keys()])].sort();
  const comparisonComplete =
    comparison === "success" ||
    (comparison === "failure" &&
      report.stats?.skipped === 0 &&
      report.stats.unexpected > 0 &&
      !(report.errors ?? []).length &&
      errors.length > 0 &&
      errors.every(
        (message) =>
          /pixels? \(ratio|snapshot doesn.t exist|Expected an image/.test(message) &&
          /(?:screens|components)\/[a-z0-9-]+\/[a-z0-9-]+(?:-actual)?\.webp/.test(message),
      ));
  const inventory: Screenshot[] = [];
  for (const key of keys) {
    const images = compared.get(key) ?? {};
    const captured = candidates.has(key);
    const baseline = baselines.has(key);
    const error = errors.find(
      (message) => message.includes("Snapshot: " + key + ".webp") || message.includes(key + "-actual.webp"),
    );
    const statusOf = (): Status => {
      if (!captured) return capture === "success" ? "Missing" : "Not captured";
      if (!baseline && canonical) return "New";
      if (images.expected && images.actual) return "Changed";
      return comparisonComplete && baseline ? "Unchanged" : "Unverified";
    };
    const row: Screenshot = { key, images, status: statusOf() };
    const count = error?.match(/(\d+) pixels? \(ratio/);
    if (count) row.changedPixels = Number(count[1]);
    // Publish exact candidate bytes for new/changed/unverified screens, including partial capture runs.
    // Do not publish unchanged images or substitute the comparison run's actual for a missing candidate.
    if (captured && row.status !== "Unchanged") {
      const source = join(candidateRoot, key + ".webp");
      assert.equal(imageExtension(readFileSync(source), "actual"), "webp");
      const path = "images/" + key + "-candidate.webp";
      mkdirSync(dirname(join(output, path)), { recursive: true });
      copyFileSync(source, join(output, path));
      row.candidate = path;
    }
    if (row.images.expected && row.images.diff) {
      const diagnostic = row.key + "-highlighted.png";
      const source = join(evidence, "diagnostics", diagnostic);
      if (existsSync(source)) {
        const bytes = readFileSync(source);
        assert.equal(imageExtension(bytes, "diff"), "png");
        const path = "images/diagnostics/" + diagnostic;
        mkdirSync(dirname(join(output, path)), { recursive: true });
        copyFileSync(source, join(output, path));
        row.highlighted = path;
      }
    }
    inventory.push(row);
  }
  const metadata: ReviewMetadata = {
    captured: candidates.size,
    capture,
    comparison,
    comparisonComplete,
    captureDiagnostics: captureDiagnostics(evidence, capture),
    stats: report.stats ?? null,
    inventory,
    sections: buildSections(
      inventory.map((row) => ({ ...row, ...describeKey(row.key) })),
      sections,
    ),
  };
  writeReviewPages(metadata, output);
  writeFileSync(join(output, "report.json"), JSON.stringify(metadata, null, 2));
  return metadata;
}

const statuses: Status[] = ["Not captured", "Missing", "Changed", "New", "Unverified", "Unchanged"];
const marks = new Map<Status, string>([
  ["Not captured", "🔴"],
  ["Missing", "🔴"],
  ["Changed", "🟠"],
  ["New", "🔵"],
  ["Unverified", "⚪"],
  ["Unchanged", "🟢"],
]);

function reviewGroups(metadata: ReviewMetadata) {
  type Group = Description & { rows: Row[] };
  const groups = new Map<string, Group>();
  for (const row of metadata.inventory) {
    const description = describeKey(row.key);
    const group = groups.get(description.page) ?? { ...description, rows: [] };
    group.rows.push({ ...row, ...description });
    groups.set(description.page, group);
  }
  return [...groups.values()].sort((first, second) => {
    const priority = (group: Group) => Math.min(...group.rows.map((row) => statuses.indexOf(row.status)));
    return (
      priority(first) - priority(second) || first.url.localeCompare(second.url) || first.page.localeCompare(second.page)
    );
  });
}

function sectionRows(metadata: ReviewMetadata, section: Section): Row[] {
  const keys = new Set(section.keys);

  return metadata.inventory.filter(({ key }) => keys.has(key)).map((row) => ({ ...row, ...describeKey(row.key) }));
}

function statusSummary(rows: Row[]) {
  return (["Not captured", "Missing", "New", "Changed", "Unverified"] as const)
    .map((status) => ({ status, count: rows.filter((row) => row.status === status).length }))
    .filter(({ count }) => count > 0)
    .map(({ status, count }) => marks.get(status) + " " + count + " " + status)
    .join(" · ");
}

function startHere(metadata: ReviewMetadata, link: Link) {
  const sections = metadata.sections ?? [];
  if (sections.length === 0) return ["**Nothing to review:** every screenshot matches its approved baseline.", ""];
  const lines = [
    "### Review in this order",
    "",
    "Open the first section. Each page shows its key states side by side (Before and After), and links to every variant.",
    "",
  ];
  sections.forEach((section, index) => {
    const rows = sectionRows(metadata, section);
    lines.push(
      index +
        1 +
        ". [" +
        section.title +
        "](" +
        link("reviews/sections/" + section.slug + ".md") +
        ") — " +
        statusSummary(rows),
    );
  });
  lines.push("");

  return lines;
}

function dashboard(metadata: ReviewMetadata, link: Link, { matrix = true } = {}) {
  const counts = statuses.map((status) => metadata.inventory.filter((row) => row.status === status).length);
  const lines = [
    ...startHere(metadata, link),
    "**" + statuses.map((status, index) => status + ": " + counts[index]).join(" · ") + "**",
    "",
    "Capture: **" + (metadata.capture || "not run") + "** · Comparison: **" + (metadata.comparison || "not run") + "**",
    "",
    ...captureSummary(metadata),
    "",
    "🔴 Missing / Not captured · 🟠 Changed · 🔵 New · ⚪ Unverified · 🟢 Unchanged · — Not planned",
    "",
  ];
  if (!matrix) {
    lines.push("Open the review sections above; the full route and viewport matrix is in the overview page.", "");
    return lines.join("\n");
  }
  lines.push(
    "<details>",
    "<summary>All screenshots by route and viewport</summary>",
    "",
    "L = Light, D = Dark. Select a status to jump directly to that screenshot; select the screen to open its review page.",
    "",
    "| Screen / state | " + viewports.map(([, label]) => label).join(" | ") + " | Other |",
    "| --- | " + viewports.map(() => "---").join(" | ") + " | --- |",
  );
  const cell = (row: Row | undefined, prefix: string) =>
    row
      ? "[" + prefix + ": " + marks.get(row.status) + " " + row.status + "](" + link(row.page, row.variant) + ")"
      : "—";
  for (const group of reviewGroups(metadata)) {
    const name = "`" + group.url + "` · " + group.label + " (`" + group.screen + "`)";
    const columns = viewports.map(([viewport]) =>
      themes
        .map((theme) =>
          cell(
            group.rows.find((row) => row.viewport === viewport && row.theme === theme),
            theme === "light" ? "L" : "D",
          ),
        )
        .join(" · "),
    );
    const other = group.rows
      .filter((row) => !row.viewport)
      .map((row) => cell(row, row.variant))
      .join(" · ");
    lines.push("| [" + name + "](" + link(group.page) + ") | " + [...columns, other || "—"].join(" | ") + " |");
  }
  lines.push(
    "",
    "</details>",
    "",
    "Unverified means a candidate exists but comparison did not establish its result. No screenshot is automatically approved.",
    "",
  );
  return lines.join("\n");
}

const keyViewport = "desktop";
const keyTheme = "light";

/** One block per screen state, represented by its desktop light capture, shown Before next to After. */
function keyStates(rows: Row[]) {
  const states = new Map<string, Row>();
  for (const row of rows) {
    const id = row.screen + "/" + (row.variant.replace(/^.*?-(?:light|dark)-?/, "") || "default");
    const current = states.get(id);
    const rank = (candidate: Row) =>
      (candidate.images.actual || candidate.candidate ? 0 : 4) +
      (candidate.viewport === keyViewport ? 0 : 2) +
      (candidate.theme === keyTheme ? 0 : 1);
    if (!current || rank(row) < rank(current)) states.set(id, row);
  }

  return [...states.values()];
}

function writeSectionPages(metadata: ReviewMetadata, output: string) {
  for (const section of metadata.sections ?? []) {
    const rows = sectionRows(metadata, section);
    const image = (path: string | undefined) => "../../" + path;
    const lines = [
      "# " + section.title,
      "",
      "[Back to review order](../../README.md)",
      "",
      "**" + rows.length + " screenshots to review:** " + statusSummary(rows),
      "",
      "Each state below is its desktop light capture. Every other viewport and theme is listed under *All variants*.",
      "",
    ];
    for (const row of keyStates(rows)) {
      lines.push(
        "## " + row.url + " · " + row.label,
        "",
        "**" + marks.get(row.status) + " " + row.status + "** · `" + row.variant + "`",
        "",
      );
      const before = row.images.expected;
      const after = row.highlighted ?? row.images.actual ?? row.candidate;
      if (before && after) {
        lines.push(
          "| Before | After |",
          "| --- | --- |",
          "| ![Before](" + image(before) + ") | ![After](" + image(after) + ") |",
          "",
        );
      } else if (after) {
        lines.push("![After](" + image(after) + ")", "");
      } else {
        lines.push(screenshotExplanation(row, metadata) || "No screenshot is available for this state.", "");
      }
      lines.push("[Full evidence for this screenshot](../../" + row.page + "#" + row.variant + ")", "");
    }
    lines.push("<details>", "<summary>All variants (" + rows.length + ")</summary>", "");
    lines.push(
      "| Screen / state | " + viewports.map(([, label]) => label).join(" | ") + " | Other |",
      "| --- | " + viewports.map(() => "---").join(" | ") + " | --- |",
    );
    const groups = Map.groupBy(rows, (row) => row.page);
    const cell = (row: Row | undefined, prefix: string) =>
      row ? "[" + prefix + ": " + marks.get(row.status) + "](../../" + row.page + "#" + row.variant + ")" : "—";
    for (const [page, members] of groups) {
      const first = members[0]!;
      const columns = viewports.map(([viewport]) =>
        themes
          .map((theme) =>
            cell(
              members.find((row) => row.viewport === viewport && row.theme === theme),
              theme === "light" ? "L" : "D",
            ),
          )
          .join(" · "),
      );
      const other = members
        .filter((row) => !row.viewport)
        .map((row) => cell(row, row.variant))
        .join(" · ");
      lines.push(
        "| [" +
          first.url +
          " · " +
          first.label +
          "](../../" +
          page +
          ") | " +
          [...columns, other || "—"].join(" | ") +
          " |",
      );
    }
    lines.push("", "</details>", "");
    const destination = join(output, "reviews", "sections", section.slug + ".md");
    mkdirSync(dirname(destination), { recursive: true });
    writeFileSync(destination, lines.join("\n"));
  }
}

function writeReviewPages(metadata: ReviewMetadata, output: string) {
  writeSectionPages(metadata, output);
  writeFileSync(
    join(output, "README.md"),
    "# Visual review\n\n" + dashboard(metadata, (path, variant) => path + (variant ? "#" + variant : "")),
  );
  for (const group of reviewGroups(metadata)) {
    const lines = [
      "# " + group.url,
      "",
      "**State:** " + group.label + " · **Screen key:** `" + group.screen + "`",
      "",
      "[Back to overview](../../../README.md)",
      "",
    ];
    for (const row of group.rows) {
      const image = (path: string | undefined) => "../../../" + path;
      lines.push("## " + row.variant, "", "**" + marks.get(row.status) + " " + row.status + "**", "");
      if (row.changedPixels !== undefined) {
        lines.push("Changed pixels: " + row.changedPixels + " (Playwright)", "");
      }
      if (row.candidate) lines.push("[Open original capture candidate](" + image(row.candidate) + ")", "");
      const after = row.highlighted ?? row.images.actual ?? row.candidate;
      const original = row.images.actual ?? row.candidate;
      if (after) lines.push("[![After](" + image(after) + ")](" + image(original) + ")", "");
      if (row.images.expected || row.images.diff) {
        lines.push("<details>", "<summary>Before / Diff</summary>", "");
        for (const [kind, label] of [
          ["expected", "Before"],
          ["diff", "Diff"],
        ] as const) {
          if (row.images[kind]) {
            lines.push("**" + label + "**", "", "![" + label + "](" + image(row.images[kind]) + ")", "");
          }
        }
        lines.push("</details>", "");
      }
      const explanation = screenshotExplanation(row, metadata);
      if (explanation) lines.push(explanation, "");
      lines.push("---", "");
    }
    const destination = join(output, group.page);
    mkdirSync(dirname(destination), { recursive: true });
    writeFileSync(destination, lines.join("\n") + "\n");
  }
}

interface Publication {
  repository: string;
  sourceSha: string;
  runId: string;
  attempt: string;
  artifactId: string;
  comparison: string;
  commit: string;
}

export function renderSummary(
  metadata: ReviewMetadata,
  { repository, sourceSha, runId, attempt, artifactId, comparison, commit }: Publication,
) {
  assert(/^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/.test(repository));
  assert(/^[a-f0-9]{40}$/.test(sourceSha));
  assert(/^\d+$/.test(runId) && /^\d+$/.test(attempt) && /^\d+$/.test(artifactId));
  assert(["success", "failure", "skipped", "cancelled", ""].includes(comparison));
  assert(/^[a-f0-9]{40}$/.test(commit));
  const root = "https://github.com/" + repository + "/blob/" + commit + "/";
  return [
    "## Visual regression report",
    "",
    "Source: `" + sourceSha + "` · run " + runId + " · attempt " + attempt,
    "",
    "[Open visual review overview](" +
      root +
      "README.md) · [Full evidence artifact](https://github.com/" +
      repository +
      "/actions/runs/" +
      runId +
      "/artifacts/" +
      artifactId +
      ")",
    "",
    "[Inspect capture and comparison job logs](https://github.com/" + repository + "/actions/runs/" + runId + ")",
    "",
    "**Captured screenshots:** " + metadata.captured + " / " + metadata.inventory.length,
    "",
    dashboard(metadata, (path, variant) => root + path + (variant ? "#" + variant : ""), { matrix: false }),
  ].join("\n");
}
