import { globSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { LayoutGrid } from "lucide-react";
import { expect, test } from "vitest";
import { parse } from "yaml";
import { isSettingsLink, isSettingsRoute, linkIcon } from "./navigation.ts";

const root = fileURLToPath(
  new URL(
    "../../../../../../../server/apps/migration/src/main/resources/migration/reconciliation/apps/",
    import.meta.url,
  ),
);

interface Manifest {
  pages: { id: string; navigation?: { group: string; icon: string; description?: string } }[];
}

const links = globSync("*/manifest.yaml", { cwd: root })
  .flatMap((file) => (parse(readFileSync(root + file, "utf8")) as Manifest).pages)
  .flatMap(({ id, navigation }) => (navigation ? [{ id, ...navigation }] : []));

test.each(links)("shows the built-in page $id in the navigation", (link) => {
  expect(linkIcon(link)).not.toBe(LayoutGrid);
  // Settings explains each of its links. The sidebar has only these two groups besides them.
  expect(isSettingsLink(link) ? link.description : ["workspace", "team"].includes(link.group)).toBeTruthy();
});

test("a page of a settings group belongs to Settings", () => {
  const link = { label: "Roles", path: "/access/roles", group: "peopleAccess", icon: "shield-check" };

  expect(isSettingsRoute("/settings", [])).toBe(true);
  expect(isSettingsRoute("/access/roles", [link])).toBe(true);
  expect(isSettingsRoute("/access/roles", [{ ...link, group: "team" }])).toBe(false);
});
