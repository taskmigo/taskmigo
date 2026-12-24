import { readdir, readFile } from "node:fs/promises";
import { parse } from "yaml";

/** The built-in apps of the server, so that visual tests show the pages that ship. */
const root = new URL(
  "../../../../server/apps/migration/src/main/resources/migration/reconciliation/apps/",
  import.meta.url,
);

interface Page {
  id: string;
  path: string;
  code: string;
  title: string;
  file: string;
  parent?: string;
  navigation?: { group: string; icon: string; description?: string };
}

interface Manifest {
  id: string;
  version: string;
  operations?: string[];
  pages: Page[];
}

type Messages = Record<string, Record<string, unknown>>;

async function read<T>(path: string): Promise<T> {
  return parse(await readFile(new URL(path, root), "utf8")) as T;
}

async function readApps(locale: string) {
  const names = (await readdir(root)).toSorted();

  return Promise.all(
    names.map(async (app) => ({
      manifest: await read<Manifest>(`${app}/manifest.yaml`),
      messages: await read<Messages>(`${app}/locales/${locale}.yaml`),
    })),
  );
}

/** Texts of the built-in manifests always look like `$t(roles.title)`. */
function translate(text: string, messages: Messages) {
  const [, group = "", key = ""] = /^\$t\((\w+)\.(\w+)\)$/.exec(text) ?? [];

  return String(messages[group]?.[key]);
}

/** Answers like `GET /api/v0/apps`. */
export async function listApps(locale: string) {
  const apps = await readApps(locale);

  return apps.flatMap(({ manifest, messages }) =>
    [...Map.groupBy(manifest.pages, (page) => page.code)].map(([code, pages]) => ({
      code,
      links: pages.flatMap(({ path, title, navigation }) =>
        navigation
          ? [
              {
                label: translate(title, messages),
                description: navigation.description ? translate(navigation.description, messages) : null,
                path,
                group: navigation.group,
                icon: navigation.icon,
              },
            ]
          : [],
      ),
    })),
  );
}

function match(page: Page, path: string) {
  const names = page.path.split("/");
  const values = path.split("/");
  const params: Record<string, string> = {};
  if (names.length !== values.length) {
    return;
  }
  for (const [index, name] of names.entries()) {
    const value = values[index] ?? "";
    if (name.startsWith("{")) {
      params[name.slice(1, -1)] = value;
    } else if (name !== value) {
      return;
    }
  }

  return params;
}

/** Answers like `GET /api/v0/apps/pages`, or returns undefined when there is no such page. */
export async function appPage(path: string, locale: string) {
  const candidates = (await readApps(locale)).flatMap(({ manifest, messages }) =>
    manifest.pages.flatMap((page) => {
      const params = match(page, path);

      return params ? [{ manifest, messages, page, params }] : [];
    }),
  );
  // A page without parameters wins.
  const found = candidates.toSorted((a, b) => Object.keys(a.params).length - Object.keys(b.params).length)[0];
  if (!found) {
    return;
  }
  const { manifest, messages, page, params } = found;

  return {
    app: manifest.id,
    version: manifest.version,
    id: page.id,
    title: translate(page.title, messages),
    parents: manifest.pages
      .filter(({ id }) => id === page.parent)
      .map((parent) => ({ title: translate(parent.title, messages), path: parent.path })),
    pages: Object.fromEntries(manifest.pages.map(({ id, path }) => [id, path])),
    params,
    operations: manifest.operations ?? [],
    definition: await read(`${manifest.id}/${page.file}`),
    messages,
  };
}
