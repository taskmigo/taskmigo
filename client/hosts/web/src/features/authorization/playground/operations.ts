import type { PlaygroundAttribute, PlaygroundDraft, PlaygroundOperation } from "@taskmigo/protocol";

export const requestMethods = ["GET", "POST", "PUT", "PATCH", "DELETE"] as const;
export type RequestMethod = (typeof requestMethods)[number];

/** Stands for an identifier in a suggested path. Every identifier of the API is a UUID. */
const sampleId = "00000000-0000-7000-8000-000000000001";

const variable = /\{[^/{}]+\}/g;

/** The actions a draft targets, matched like the server: the whole path template against the target pattern. */
export function coveredOperations(
  operations: readonly PlaygroundOperation[],
  { method, path }: Pick<PlaygroundDraft, "method" | "path">,
) {
  let pattern: RegExp;

  try {
    pattern = new RegExp(`^(?:${path})$`, "u");
  } catch {
    return [];
  }

  return operations.filter(
    (operation) =>
      (method === "*" || operation.method === "*" || operation.method === method) && pattern.test(operation.path),
  );
}

/** Attributes an Object condition can use: every covered action that has a resource must have the attribute. */
export function sharedAttributes(operations: readonly PlaygroundOperation[]): PlaygroundAttribute[] {
  const [first, ...rest] = operations.filter(({ attributes }) => attributes.length > 0);

  return (first?.attributes ?? []).filter(({ path }) =>
    rest.every(({ attributes }) => attributes.some((attribute) => attribute.path === path)),
  );
}

const variables = (operation: PlaygroundOperation) => operation.path.match(variable)?.length ?? 0;

/** The action that serves a request. A fixed path segment wins over a variable one. */
export function findOperation(operations: readonly PlaygroundOperation[], method: string, path: string) {
  return operations
    .filter(
      (operation) =>
        (operation.method === "*" || operation.method === method) &&
        new RegExp(`^${operation.path.replaceAll(".", String.raw`\.`).replaceAll(variable, "[^/]+")}$`, "u").test(path),
    )
    .toSorted((left, right) => variables(left) - variables(right))
    .at(0);
}

export function sampleRequest(operation: PlaygroundOperation) {
  return `${operation.method === "*" ? "GET" : operation.method} ${operation.path.replaceAll(variable, sampleId)}`;
}
