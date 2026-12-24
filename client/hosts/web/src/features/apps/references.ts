/** What a reference such as `$form.username` can point to. */
export type Scope = Readonly<Record<string, unknown>>;

const reference = /^\$(\w+)((?:\.\w+)+)$/;

function isEmpty(value: unknown) {
  return value === undefined || value === null || value === "" || (Array.isArray(value) && value.length === 0);
}

function property(value: unknown, name: string): unknown {
  return typeof value === "object" && value !== null && Object.hasOwn(value, name)
    ? (value as Record<string, unknown>)[name]
    : undefined;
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

/** Replaces the references inside a value. A field or list item whose value is empty is left out. */
export function resolveReferences(value: unknown, scope: Scope): unknown {
  if (typeof value === "string") {
    if (value.startsWith("$$")) {
      return value.slice(1);
    }

    if (!value.startsWith("$")) {
      return value;
    }
    let found: unknown = scope;
    for (const name of parseReference(value) ?? ["", ""]) {
      found = property(found, name);
    }

    return found;
  }
  if (Array.isArray(value)) {
    return value.map((item: unknown) => resolveReferences(item, scope)).filter((item) => !isEmpty(item));
  }
  if (typeof value === "object" && value !== null) {
    return Object.fromEntries(
      Object.entries(value)
        .map(([key, item]) => [key, resolveReferences(item, scope)] as const)
        .filter(([, item]) => !isEmpty(item)),
    );
  }

  return value;
}
