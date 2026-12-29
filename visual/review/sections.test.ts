import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { pathToFileURL } from "node:url";

import { plannedScreens } from "./report.ts";
import { buildSections, loadSectionManifest, otherSection, type Status } from "./sections.ts";

const row = (screen: string, status: Status, group = "screens") => ({
  key: group + "/" + screen + "/desktop-light",
  group,
  screen,
  status,
});

test("sections follow priority then manifest order and omit unchanged screenshots", () => {
  const manifest = [
    { title: "First", screens: ["a-*"] },
    { title: "Second", screens: ["b", "components/*"] },
    { title: "Third", screens: ["c"] },
  ];
  const sections = buildSections(
    [
      row("a-one", "Changed"),
      row("b", "New"),
      row("c", "Unchanged"),
      row("markdown-content", "Changed", "components"),
      row("c", "Missing"),
    ],
    manifest,
  );

  assert.deepEqual(
    sections.map((section) => section.title),
    ["Third", "Second", "First"],
  );
  assert.deepEqual(sections[1]?.keys, ["screens/b/desktop-light", "components/markdown-content/desktop-light"]);
  assert.equal(sections[0]?.slug, "third");
});

test("screens outside every section are never dropped", () => {
  const sections = buildSections([row("unlisted", "Changed")], [{ title: "Only", screens: ["listed"] }]);

  assert.deepEqual(
    sections.map((section) => section.title),
    [otherSection],
  );
});

test("the first matching section owns a screen", () => {
  const sections = buildSections(
    [row("people-sort", "New")],
    [
      { title: "People", screens: ["people*"] },
      { title: "Everything", screens: ["*"] },
    ],
  );

  assert.deepEqual(
    sections.map((section) => section.title),
    ["People"],
  );
});

test("the committed manifest is valid and covers every planned screen", () => {
  const manifest = loadSectionManifest();
  const titles = manifest.map((section) => section.title);
  assert.equal(new Set(titles).size, titles.length, "Section titles must be unique");
  const planned = [...new Set(plannedScreens())].map((key) => {
    const [group = "", screen = ""] = key.split("/");

    return row(screen, "New", group);
  });
  const unlisted = buildSections(planned, manifest).find((section) => section.title === otherSection);

  assert.equal(unlisted, undefined, "List these screens in sections.json: " + unlisted?.keys.join(", "));
});

test("an invalid manifest is rejected", () => {
  const directory = mkdtempSync(join(tmpdir(), "review-sections-"));
  try {
    const load = (content: unknown) => {
      const path = join(directory, "sections.json");
      writeFileSync(path, JSON.stringify(content));

      return loadSectionManifest(pathToFileURL(path));
    };

    assert.throws(() => load({}), /array/);
    assert.throws(() => load([{ title: "", screens: ["a"] }]), /title/);
    assert.throws(() => load([{ title: "x", screens: ["A"] }]), /screen patterns/);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
