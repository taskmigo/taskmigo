import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { matchesGlob } from "node:path";
import { test } from "node:test";

const read = (path) => readFileSync(new URL("../../" + path, import.meta.url), "utf8");

const instances = [...read("client/vitest.config.ts").matchAll(/browser: "\w+",\s+name: "([\w-]+)"/g)].map(([, name]) =>
  name.replace(/^storybook-.+/, "storybook"),
);
const jobs = read(".github/workflows/client.yaml")
  .split("- browsers: ")
  .slice(1)
  .map((row) => {
    const project = /^ +project: (\S+)$/m.exec(row)[1];
    const options = /^ +options: (.+)$/m.exec(row)?.[1] ?? "";
    const globs = [project, ...[...options.matchAll(/--project '?([^\s']+)'?/g)].map(([, name]) => name)];
    return {
      name: row.split("\n")[0],
      selected: instances.filter((instance) => globs.some((glob) => matchesGlob(instance, glob))),
    };
  });

test("the parts of the modern and of the minimum component tests each run every browser project once", () => {
  assert.ok(instances.length > 1 && instances.includes("storybook"));
  for (const modern of [true, false]) {
    const parts = jobs.filter(({ name }) => name.startsWith("modern ") === modern);
    assert.deepEqual(parts.flatMap(({ selected }) => selected).sort(), [...instances].sort());
  }
});

test("no component test job runs more than two browsers at once", () => {
  assert.equal(jobs.length, 6);
  // Storybook runs after the other projects.
  for (const { name, selected } of jobs) {
    assert.ok(selected.filter((instance) => instance !== "storybook").length <= 2, name);
  }
});
