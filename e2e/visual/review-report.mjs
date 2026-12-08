import assert from "node:assert/strict";
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { pathToFileURL } from "node:url";

import { isLosslessWebp } from "./lossless-webp.mjs";

const imagePath = /^(?:screens|components)\/[a-z0-9-]+\/[a-z0-9-]+-(?:actual|expected|diff)\.webp$/;

const screenUrls = new Map([
  ["home", "/"],
  ["account", "/account"],
  ["login", "/login"],
  ["workspace", "/overview"],
  // Historical snapshot keys retain the approved Before images across the terminology change.
  ["work-items", "/work/tickets"],
  ["create-work-item", "/work/tickets/new"],
  ["settings", "/settings"],
]);

function comparisonTitle(key) {
  const [group, screen, variant] = key.split("/");
  const url = group === "screens" ? screenUrls.get(screen) : undefined;
  if (!url) return group + "/" + screen;
  return screen === "login" && variant.endsWith("-error") ? url + "?error" : url;
}

function imageExtension(bytes, kind) {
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

function files(root) {
  if (!existsSync(root)) return [];
  return readdirSync(root, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name))
    .sort();
}

function comparisonErrors(report) {
  const errors = [];
  function visit(suite) {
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

export function prepare(evidence, output) {
  mkdirSync(output, { recursive: true });
  const reportPath = join(evidence, "report.json");
  const report = existsSync(reportPath) ? JSON.parse(readFileSync(reportPath, "utf8")) : {};
  const errors = comparisonErrors(report);
  const root = join(evidence, "test-results");
  const rows = new Map();
  for (const file of files(root)) {
    const [, ...parts] = relative(root, file).split("/");
    const name = parts.join("/");
    if (!imagePath.test(name)) continue;
    const match = name.match(/-(actual|expected|diff)\.webp$/);
    const kind = match[1];
    const key = name.slice(0, -match[0].length);
    const bytes = readFileSync(file);
    const extension = imageExtension(bytes, kind);
    const row = rows.get(key) ?? { key, images: {} };
    assert(!row.images[kind], "Duplicate comparison attachment: " + name);
    row.images[kind] = "images/" + key + "-" + kind + "." + extension;
    rows.set(key, row);
    const destination = join(output, row.images[kind]);
    mkdirSync(dirname(destination), { recursive: true });
    copyFileSync(file, destination);
  }
  // Missing baselines may have no diff attachment. Publish the actual candidate only.
  for (const error of errors) {
    const missing = error.match(/(?:screens|components)\/[a-z0-9-]+\/[a-z0-9-]+\.webp/g) ?? [];
    for (const name of missing) {
      const key = name.slice(0, -5);
      if (rows.has(key)) continue;
      const candidate = join(evidence, "candidates", name);
      if (!existsSync(candidate)) continue;
      const bytes = readFileSync(candidate);
      assert(isLosslessWebp(bytes), "Invalid missing-baseline candidate");
      const path = "images/" + key + "-actual.webp";
      mkdirSync(dirname(join(output, path)), { recursive: true });
      copyFileSync(candidate, join(output, path));
      rows.set(key, { key, images: { actual: path } });
    }
  }
  const comparisons = [...rows.values()].filter((row) => row.images.actual);
  for (const row of comparisons) {
    const error = errors.find((message) => message.includes(row.key + "-actual.webp"));
    const count = error?.match(/(\d+) pixels? \(ratio/);
    if (count) row.changedPixels = Number(count[1]);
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
  }
  const metadata = {
    captured: files(join(evidence, "candidates")).filter((file) => file.endsWith(".webp")).length,
    stats: report.stats ?? null,
    comparisons,
  };
  writeFileSync(join(output, "report.json"), JSON.stringify(metadata, null, 2));
  return metadata;
}

export function renderSummary(metadata, { repository, sourceSha, runId, attempt, artifactId, comparison, commit }) {
  assert(/^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/.test(repository));
  assert(/^[a-f0-9]{40}$/.test(sourceSha));
  assert(/^\d+$/.test(runId) && /^\d+$/.test(attempt) && /^\d+$/.test(artifactId));
  assert(["success", "failure", "skipped", "cancelled", ""].includes(comparison));
  assert(!commit || /^[a-f0-9]{40}$/.test(commit));
  const lines = [
    "## Visual regression report",
    "",
    "Source: `" + sourceSha + "` · run " + runId + " · attempt " + attempt,
    "",
    "**Comparison:** " + (comparison || "not run") + " · **Captured screenshots:** " + metadata.captured,
    "",
    "**Failed screenshot comparisons:** " + metadata.comparisons.length,
    "",
    "[Full visual evidence artifact](https://github.com/" +
      repository +
      "/actions/runs/" +
      runId +
      "/artifacts/" +
      artifactId +
      ")",
    "",
    "Expand a URL and variant to review Before, After and Diff. Red outlines on After are diagnostic only; select the image to open the original, unannotated candidate. These are review candidates, not approved baselines.",
    "",
  ];
  if (metadata.stats) {
    lines.push(
      "**Playwright tests:** " +
        metadata.stats.expected +
        " passed, " +
        metadata.stats.unexpected +
        " failed, " +
        metadata.stats.skipped +
        " skipped.",
      "",
    );
  }
  if (!metadata.comparisons.length) {
    lines.push(
      "No failed screenshot attachments. If the comparison failed, inspect the job log for a build or behavior error.",
      "",
    );
  }
  const groups = new Map();
  for (const row of metadata.comparisons) {
    const title = comparisonTitle(row.key);
    const rows = groups.get(title) ?? [];
    rows.push(row);
    groups.set(title, rows);
  }
  const imageUrl = (path) => "https://raw.githubusercontent.com/" + repository + "/" + commit + "/" + path;
  for (const [title, rows] of groups) {
    lines.push("<details>", "<summary><code>" + title + "</code></summary>", "");
    for (const row of rows) {
      const variant = row.key.split("/").at(-1);
      lines.push("<details>", "<summary>" + variant + "</summary>", "");
      if (Number.isSafeInteger(row.changedPixels)) {
        lines.push("**Changed pixels:** " + row.changedPixels + " (Playwright)", "");
      }
      lines.push("| Before | After | Diff |", "| --- | --- | --- |");
      lines.push(
        "| " +
          ["expected", "actual", "diff"]
            .map((kind) => {
              const path = row.images[kind];
              if (!path || !commit) return "Not available";
              const original = imageUrl(path);
              const preview = kind === "actual" && row.highlighted ? imageUrl(row.highlighted) : original;
              return "[![" + kind + "](" + preview + ")](" + original + ")";
            })
            .join(" | ") +
          " |",
        "",
        "</details>",
        "",
      );
    }
    lines.push("</details>", "");
  }
  return lines.join("\n") + "\n";
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const [mode, first, second] = process.argv.slice(2);
  if (mode === "prepare") {
    prepare(first, second);
  } else if (mode === "summary") {
    const metadata = JSON.parse(readFileSync(join(first, "report.json"), "utf8"));
    process.stdout.write(
      renderSummary(metadata, {
        repository: process.env.GITHUB_REPOSITORY,
        sourceSha: process.env.SOURCE_SHA,
        runId: process.env.GITHUB_RUN_ID,
        attempt: process.env.GITHUB_RUN_ATTEMPT,
        artifactId: process.env.ARTIFACT_ID,
        comparison: process.env.COMPARISON,
        commit: second,
      }),
    );
  } else {
    throw new Error("Expected prepare or summary");
  }
}
