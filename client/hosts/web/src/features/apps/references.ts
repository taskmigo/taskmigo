/** What a reference such as `$form.username` can point to. */
export type Scope = Readonly<Record<string, unknown>>;

const reference = /^\$(\w+)((?:\.\w+)+)$/;

export function isEmpty(value: unknown) {
  return value === undefined || value === null || value === "" || (Array.isArray(value) && value.length === 0);
}

/** Reads a path such as `groups.assigned` or `emails.0`. */
export function readPath(value: unknown, path: string): unknown {
  let current = value;
  for (const name of path.split(".")) {
    current =
      typeof current === "object" && current !== null && Object.hasOwn(current, name)
        ? (current as Record<string, unknown>)[name]
        : undefined;
  }

  return current;
}

/** The names in a reference: `$form.username` gives `["form", "username"]`. Undefined for any other text. */
export function parseReference(text: string): [string, ...string[]] | undefined {
  const [, root, path = ""] = reference.exec(text) ?? [];

  return root === undefined ? undefined : [root, ...path.slice(1).split(".")];
}

/** Every reference inside a value of a page file. */
export function referencesOf(value: unknown): string[] {
  if (typeof value === "string") {
    return value.startsWith("$") && !value.startsWith("$$") ? [value] : [];
  }

  return typeof value === "object" && value !== null ? Object.values(value).flatMap((item) => referencesOf(item)) : [];
}

function resolveText(text: string, scope: Scope) {
  if (text.startsWith("$$")) {
    return text.slice(1);
  }

  return text.startsWith("$") ? readPath(scope, text.slice(1)) : text;
}

/** Replaces the references inside a value. A field or list item whose value is empty is left out, unless kept. */
export function resolveReferences(value: unknown, scope: Scope, keepEmpty = false): unknown {
  if (typeof value === "string") {
    return resolveText(value, scope);
  }
  if (Array.isArray(value)) {
    return value
      .map((item: unknown) => resolveReferences(item, scope, keepEmpty))
      .filter((item) => keepEmpty || !isEmpty(item));
  }
  if (typeof value === "object" && value !== null) {
    return Object.fromEntries(
      Object.entries(value)
        .map(([key, item]) => [key, resolveReferences(item, scope, keepEmpty)] as const)
        .filter(([, item]) => keepEmpty || !isEmpty(item)),
    );
  }

  return value;
}
