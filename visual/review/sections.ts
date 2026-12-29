import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

/** What the comparison established about one screenshot. */
export type Status = "Not captured" | "Missing" | "New" | "Changed" | "Unverified" | "Unchanged";

interface SectionManifest {
  title: string;
  screens: string[];
}

/** The part of a screenshot that decides its section. */
export interface SectionRow {
  key: string;
  group: string;
  screen: string;
  status: Status;
}

/** One page of the review, with the keys of its screenshots. */
export interface Section {
  title: string;
  slug: string;
  keys: string[];
}

/** Review sections group screenshots by product area so a reviewer reads one page per area, in a fixed order. */
const manifestUrl = new URL("./sections.json", import.meta.url);

// Failures first, then screens nobody has approved yet, then differences from an approved baseline.
const priority = new Map<Status, number>([
  ["Not captured", 0],
  ["Missing", 0],
  ["New", 1],
  ["Changed", 2],
  ["Unverified", 3],
]);

export const otherSection = "Other changes";

export function loadSectionManifest(url: URL | string = manifestUrl): SectionManifest[] {
  const manifest = JSON.parse(readFileSync(url, "utf8"));
  assert(Array.isArray(manifest), "Review sections must be an array");
  for (const section of manifest) {
    assert(typeof section.title === "string" && section.title.length > 0, "Review section needs a title");
    assert(
      Array.isArray(section.screens) && section.screens.every((screen: string) => /^[a-z0-9*/-]+$/.test(screen)),
      "Review section needs screen patterns: " + section.title,
    );
  }
  return manifest;
}

function matches(pattern: string, id: string) {
  return pattern.endsWith("*") ? id.startsWith(pattern.slice(0, -1)) : id === pattern;
}

export function slugOf(title: string) {
  return title
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, "-")
    .replaceAll(/^-|-$/g, "");
}

/**
 * Assign every screenshot that needs review to the first section that lists its screen, in manifest order.
 * Unlisted screens are never dropped: they land in a final "Other changes" section.
 */
export function buildSections(rows: SectionRow[], manifest: SectionManifest[]): Section[] {
  interface Group {
    title: string;
    patterns: string[];
    rows: SectionRow[];
  }
  const rank = (row: SectionRow) => priority.get(row.status) ?? Infinity;
  const sections = manifest.map(({ title, screens }): Group => ({ title, patterns: screens, rows: [] }));
  const other: Group = { title: otherSection, patterns: [], rows: [] };
  for (const row of rows) {
    if (!priority.has(row.status)) continue;
    const id = row.group === "screens" ? row.screen : row.group + "/" + row.screen;
    const owner = sections.find((section) => section.patterns.some((pattern) => matches(pattern, id))) ?? other;
    owner.rows.push(row);
  }
  const used = [...sections, other].filter((section) => section.rows.length > 0);
  const best = (section: Group) => Math.min(...section.rows.map(rank));

  // The sort is stable, so sections of the same priority keep the order of the manifest.
  return used
    .sort((first, second) => best(first) - best(second))
    .map((section) => ({
      title: section.title,
      slug: slugOf(section.title),
      keys: section.rows.map((row) => row.key),
    }));
}
