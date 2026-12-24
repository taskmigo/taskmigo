import { readdirSync, readFileSync } from "node:fs";
import type { AppPage } from "@taskmigo/protocol";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import { renderPage } from "./AppPageView.tsx";
import { workspacePages } from "#/routes.ts";

const root = new URL(
  "../../../../../../server/apps/migration/src/main/resources/migration/reconciliation/apps/",
  import.meta.url,
);

const locales = ["en", "vi", "ja"] as const;

interface Manifest {
  id: string;
  version: string;
  operations?: string[];
  locales?: { default: string; supported: string[] };
  pages: { id: string; path: string; title: string; file: string }[];
}

function read(path: string): unknown {
  return parse(readFileSync(new URL(path, root), "utf8"));
}

function keys(messages: unknown, prefix = ""): string[] {
  return typeof messages === "object" && messages !== null
    ? Object.entries(messages).flatMap(([key, value]) => keys(value, `${prefix}/${key}`))
    : [prefix];
}

const apps = readdirSync(root).map((app) => read(`${app}/manifest.yaml`) as Manifest);

const pages = apps.flatMap((manifest) => manifest.pages.map((page) => ({ manifest, ...page })));

// The server checks that the files exist. Only this host knows its components and operations.
describe("the built-in apps", () => {
  it.each(pages)("shows every block of $path in every language", ({ manifest, id, path, title, file }) => {
    for (const locale of locales) {
      const page: AppPage = {
        app: manifest.id,
        version: manifest.version,
        id,
        title,
        parents: [],
        params: Object.fromEntries([...path.matchAll(/\{(\w+)\}/g)].map(([, name = ""]) => [name, "42"])),
        pages: {
          ...Object.fromEntries(manifest.pages.map((other) => [other.id, other.path])),
          ...workspacePages,
        },
        operations: manifest.operations ?? [],
        definition: read(`${manifest.id}/${file}`) as AppPage["definition"],
        messages: read(`${manifest.id}/locales/${locale}.yaml`) as AppPage["messages"],
      };

      const { blocks } = renderPage(page, { locale, userId: "ada", renderTitle: () => title });

      expect(blocks).not.toHaveLength(0);
      expect(blocks).not.toContain(undefined);
    }
  });

  it.each(apps.filter((manifest) => manifest.locales))("translates all texts of $id", ({ id, locales: declared }) => {
    expect(declared?.supported).toEqual(locales);
    const [english, ...translations] = locales.map((locale) => keys(read(`${id}/locales/${locale}.yaml`)));

    for (const translation of translations) {
      expect(translation).toEqual(english);
    }
  });
});
