import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

/** Review sections group screenshots by product area so a reviewer reads one page per area, in a fixed order. */
const manifestUrl = new URL("./review-sections.json", import.meta.url);

// Failures first, then screens nobody has approved yet, then differences from an approved baseline.
const priority = new Map([
  ["Not captured", 0],
  ["Missing", 0],
  ["New", 1],
  ["Changed", 2],
  ["Unverified", 3],
]);

export const otherSection = "Other changes";

export function loadSectionManifest(url = manifestUrl) {
  const manifest = JSON.parse(readFileSync(url, "utf8"));
  assert(Array.isArray(manifest), "Review sections must be an array");
  for (const section of manifest) {
    assert(typeof section.title === "string" && section.title.length > 0, "Review section needs a title");
    assert(
      Array.isArray(section.screens) && section.screens.every((screen) => /^[a-z0-9*/-]+$/.test(screen)),
      "Review section needs screen patterns: " + section.title,
    );
  }
  return manifest;
}

function matches(pattern, id) {
  return pattern.endsWith("*") ? id.startsWith(pattern.slice(0, -1)) : id === pattern;
}

export function slugOf(title) {
  return title
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, "-")
    .replaceAll(/^-|-$/g, "");
}

/**
 * Assign every screenshot that needs review to the first section that lists its screen, in manifest order.
 * Unlisted screens are never dropped: they land in a final "Other changes" section.
 */
export function buildSections(rows, manifest) {
  const sections = [...manifest.map((section) => ({ title: section.title, patterns: section.screens, rows: [] }))];
  const other = { title: otherSection, patterns: [], rows: [] };
  for (const row of rows) {
    if (!priority.has(row.status)) continue;
    const id = row.group === "screens" ? row.screen : row.group + "/" + row.screen;
    const owner = sections.find((section) => section.patterns.some((pattern) => matches(pattern, id))) ?? other;
    owner.rows.push(row);
  }
  const used = [...sections, other].filter((section) => section.rows.length > 0);
  const best = (section) => Math.min(...section.rows.map((row) => priority.get(row.status)));
  const order = new Map(used.map((section, index) => [section, index]));

  return used
    .sort((first, second) => best(first) - best(second) || order.get(first) - order.get(second))
    .map((section) => ({
      title: section.title,
      slug: slugOf(section.title),
      keys: section.rows.map((row) => row.key),
    }));
}
