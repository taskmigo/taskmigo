import type { PlaygroundAttribute, PlaygroundInput, PlaygroundOperation, PlaygroundProblem } from "@taskmigo/protocol";
import { findNodeAtLocation, getLocation, getNodeValue, parseTree, type Node, type ParseError } from "jsonc-parser";
import { referencedKind, type AttributeCatalog, type NamedTemplate, type Suggestion } from "./attributes.ts";
import { coveredOperations, findOperation, requestMethods, sampleRequest } from "./operations.ts";

const strict = { allowTrailingComma: false, disallowComments: true };
const rootKeys = ["user", "request", "template", "object"] as const;
type RootKey = (typeof rootKeys)[number];

type SyntaxProblem = "propertyName" | "value" | "colon" | "comma" | "closeBrace" | "closeBracket" | "other";

/** By `ParseErrorCode`, a const enum that isolated modules cannot read. */
const syntaxProblems = new Map<number, SyntaxProblem>([
  [3, "propertyName"],
  [4, "value"],
  [5, "colon"],
  [6, "comma"],
  [7, "closeBrace"],
  [8, "closeBracket"],
]);

/** A problem at a place in the JSON. The page puts it into words. */
export type InputIssue = { from: number; to: number } & (
  | { code: "syntax"; problem: SyntaxProblem }
  | { code: "notAnObject" | "requestFormat" | "objectNotSupported" | "userNotFound" | "userNotActive" }
  | { code: "operationNotFound" | "operationNotGoverned" }
  | { code: "missingKey" | "unknownKey" | "duplicateKey" | "unknownAttribute" | "requiredAttribute"; name: string }
  | { code: "wrongType"; expected: PlaygroundAttribute["valueType"] | "OBJECT" }
  | { code: "notNullable"; name: string }
  | { code: "templateNotFound"; name: string }
  | { code: "notInTemplate"; name: string; template: string }
  | { code: "unknownOption"; template: string; options: string }
);

export interface InputDocument {
  source: string;
  root: Node | undefined;
  errors: readonly ParseError[];
  /** The request to test, when the JSON says at least who does what. */
  input: PlaygroundInput | undefined;
  /** The Template version the input names. */
  template: string | undefined;
}

function stringAt(root: Node | undefined, key: RootKey) {
  const node = root && findNodeAtLocation(root, [key]);

  return node?.type === "string" && typeof node.value === "string" ? node.value : undefined;
}

function parseRequest(request: string | undefined) {
  const match = /^([A-Z]+) (\/[^?#\s]*)$/.exec(request ?? "");
  const method = requestMethods.find((candidate) => candidate === match?.[1]);
  const path = match?.[2];

  return method && path ? { method, path } : undefined;
}

export function readInput(source: string): InputDocument {
  const errors: ParseError[] = [];
  const root = parseTree(source, errors, strict);
  const user = stringAt(root, "user")?.trim();
  const request = parseRequest(stringAt(root, "request"));
  const object = root && findNodeAtLocation(root, ["object"]);
  const readable = errors.length === 0 && user && request && (!object || object.type === "object");

  return {
    source,
    root,
    errors,
    template: stringAt(root, "template") || undefined,
    input: readable
      ? { user, ...request, ...(object && { object: getNodeValue(object) as Record<string, unknown> }) }
      : undefined,
  };
}

const range = ({ offset, length }: Node) => ({ from: offset, to: offset + length });

function properties(node: Node | undefined) {
  return (node?.type === "object" ? (node.children ?? []) : []).flatMap(({ children }) => {
    const [key, value] = children ?? [];

    return key && value ? [{ key, value, name: String(key.value) }] : [];
  });
}

const formats = {
  UUID: /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i,
  DATE: /^\d{4}-\d{2}-\d{2}$/,
  DATETIME: /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/,
};

function fits({ valueType }: PlaygroundAttribute, { type, value, children = [] }: Node) {
  if (valueType === "BOOLEAN" || valueType === "NUMBER") {
    return type === valueType.toLowerCase();
  }
  if (valueType === "ENUM" && type === "array") {
    return children.every((element) => element.type === "string");
  }
  if (type !== "string" || valueType === "ENUM" || valueType === "STRING") {
    return type === "string";
  }

  return formats[valueType].test(String(value)) && (valueType === "UUID" || !Number.isNaN(Date.parse(String(value))));
}

/** What is known about the world the input talks about. A part that is still loading is left out. */
export interface InputKnowledge {
  operations: readonly PlaygroundOperation[];
  catalog: AttributeCatalog;
  /** The Template version the input names, or `missing` when there is none by that name. */
  template?: NamedTemplate | "missing" | undefined;
}

function attributeIssues(
  { key, value, name }: ReturnType<typeof properties>[number],
  operation: PlaygroundOperation,
  { catalog, template }: InputKnowledge,
): InputIssue[] {
  const attribute = operation.attributes.find(({ path }) => path === name);

  if (!attribute) {
    return [{ ...range(key), code: "unknownAttribute", name }];
  }
  if (typeof template === "object" && !catalog.available(attribute)) {
    // A null is what a real Ticket has, so only another value misleads.
    return value.type === "null" ? [] : [{ ...range(key), code: "notInTemplate", name, template: template.name }];
  }
  if (value.type === "null") {
    return attribute.nullable ? [] : [{ ...range(value), code: "notNullable", name }];
  }
  if (!fits(attribute, value)) {
    return [{ ...range(value), code: "wrongType", expected: attribute.valueType }];
  }

  const options = typeof template === "object" && attribute.valueType === "ENUM" ? catalog.values(attribute) : [];
  const chosen = value.type === "array" ? (value.children ?? []) : [value];

  return options.length === 0 || typeof template !== "object"
    ? []
    : chosen
        .filter((node) => options.every((option) => option.value !== node.value))
        .map((node) => ({
          ...range(node),
          code: "unknownOption",
          template: template.name,
          options: options.map((option) => option.value).join(", "),
        }));
}

/** Everything that can be told about an input before it runs, in document order. */
export function inspectInput(document: InputDocument, knowledge: InputKnowledge): InputIssue[] {
  const { root, errors, source } = document;

  if (errors.length > 0) {
    // Later errors are mostly consequences of the first one.
    return errors.slice(0, 1).map(({ error, offset, length }) => ({
      from: Math.min(offset, source.length),
      to: Math.min(offset + length, source.length),
      code: "syntax",
      problem: syntaxProblems.get(error) ?? "other",
    }));
  }
  if (root?.type !== "object") {
    return [{ from: 0, to: source.length, code: "notAnObject" }];
  }

  const issues: InputIssue[] = [];
  const entries = properties(root);
  // The first of two equal keys counts; the later one is reported as a duplicate.
  const named = new Map(entries.toReversed().map((entry) => [entry.name, entry]));
  const object = named.get("object")?.value;

  for (const scope of [entries, properties(object)]) {
    for (const [index, { key, name }] of scope.entries()) {
      if (scope.findIndex((entry) => entry.name === name) !== index) {
        issues.push({ ...range(key), code: "duplicateKey", name });
      }
    }
  }

  for (const { key, value, name } of entries) {
    if (!rootKeys.some((known) => known === name)) {
      issues.push({ ...range(key), code: "unknownKey", name });
    } else if (name === "object" ? value.type !== "object" : value.type !== "string") {
      issues.push({ ...range(value), code: "wrongType", expected: name === "object" ? "OBJECT" : "STRING" });
    }
  }

  const opening = { from: root.offset, to: root.offset + 1 };
  for (const name of ["user", "request"] as const) {
    const entry = named.get(name);
    if (!entry || (entry.value.type === "string" && !String(entry.value.value).trim())) {
      issues.push({ ...(entry ? range(entry.value) : opening), code: "missingKey", name });
    }
  }

  const template = named.get("template")?.value;
  if (template && document.template && knowledge.template === "missing") {
    issues.push({ ...range(template), code: "templateNotFound", name: document.template });
  }

  const requestNode = named.get("request")?.value;
  const requestText = stringAt(root, "request");
  if (requestNode && requestText?.trim()) {
    const request = parseRequest(requestText);

    if (!request) {
      issues.push({ ...range(requestNode), code: "requestFormat" });
    } else if (knowledge.operations.length > 0) {
      const operation = findOperation(knowledge.operations, request.method, request.path);

      if (!operation) {
        issues.push({ ...range(requestNode), code: "operationNotFound" });
      } else if (object?.type === "object" && operation.attributes.length === 0) {
        issues.push({
          ...range(named.get("object")?.key ?? object),
          code: "objectNotSupported",
        });
      } else if (operation.attributes.length > 0) {
        issues.push(...properties(object).flatMap((entry) => attributeIssues(entry, operation, knowledge)));
      }
    }
  }

  return issues.toSorted((left, right) => left.from - right.from);
}

/** Puts a problem the server reported at the part of the JSON it is about. */
export function locateProblem(document: InputDocument, problem: PlaygroundProblem): InputIssue {
  const { root, source } = document;
  const whole = { from: 0, to: Math.min(1, source.length) };

  const at = (...path: string[]) => {
    const node = root && findNodeAtLocation(root, path);

    return node ? range(node) : undefined;
  };

  const name = problem.attribute ?? "";
  const objectKey = properties(root).find((entry) => entry.name === "object")?.key;

  const objectAt = objectKey ? range(objectKey) : whole;
  const attributeAt = at("object", name) ?? objectAt;

  const located = {
    USER_NOT_FOUND: { ...(at("user") ?? whole), code: "userNotFound" },
    USER_NOT_ACTIVE: { ...(at("user") ?? whole), code: "userNotActive" },
    OPERATION_NOT_FOUND: { ...(at("request") ?? whole), code: "operationNotFound" },
    OPERATION_NOT_GOVERNED: { ...(at("request") ?? whole), code: "operationNotGoverned" },
    OBJECT_NOT_SUPPORTED: { ...objectAt, code: "objectNotSupported" },
    ATTRIBUTE_UNKNOWN: { ...attributeAt, code: "unknownAttribute", name },
    ATTRIBUTE_TYPE: { ...attributeAt, code: "wrongType", expected: problem.expected ?? "STRING" },
    ATTRIBUTE_REQUIRED: { ...objectAt, code: "requiredAttribute", name },
  } satisfies Record<PlaygroundProblem["code"], InputIssue>;

  return located[problem.code];
}

/** The place in the JSON that is being written. */
interface Slot {
  path: (string | number)[];
  key: boolean;
  typed: string;
  start: number;
  end: number;
}

function slotAt(source: string, cursor: number): Slot | undefined {
  const { path, isAtPropertyKey, previousNode } = getLocation(source, cursor);

  if (
    previousNode &&
    (previousNode.type === "string" || previousNode.type === "property") &&
    source[previousNode.offset] === '"' &&
    previousNode.offset < cursor &&
    cursor <= previousNode.offset + previousNode.length
  ) {
    const { offset, length } = previousNode;
    const closed = length > 1 && source[offset + length - 1] === '"';

    // The caret after a finished string writes nothing; an unfinished one swallows the rest of its line.
    if (!closed || cursor < offset + length) {
      return {
        path,
        key: isAtPropertyKey,
        typed: source.slice(offset + 1, cursor),
        start: offset,
        end: closed ? offset + length : cursor,
      };
    }
  }

  const word = /[^\s"{}[\],:]*$/.exec(source.slice(0, cursor))?.[0] ?? "";

  const finished =
    previousNode && previousNode.type !== "property" && previousNode.offset + previousNode.length <= cursor;

  if (!word && finished && !isAtPropertyKey) {
    return undefined;
  }

  const rest = /^[^\s"{}[\],:]*/.exec(source.slice(cursor))?.[0] ?? "";

  return { path, key: isAtPropertyKey, typed: word, start: cursor - word.length, end: cursor + rest.length };
}

/** Lookups that need the server. Each returns what matches the typed text. */
export interface InputLookups {
  users: (typed: string) => Promise<{ id: string; username: string; name: string }[]>;
  templates: () => Promise<{ name: string; detail: string }[]>;
  ticketTypes: () => Promise<{ id: string; name: string }[]>;
}

export interface InputWords {
  keys: Record<RootKey, string>;
  usedByDraft: string;
  inTemplate: string;
  common: string;
  coveredByDraft: string;
  otherOperations: string;
  comparedByDraft: string;
  noValue: string;
}

export interface CompletionContext extends InputKnowledge {
  draft: { method: string; path: string };
  /** Attributes the draft reads, with the values it compares them with. */
  use: ReadonlyMap<string, ReadonlySet<string>>;
  words: InputWords;
  now: Date;
}

type Candidate = Pick<Suggestion, "label" | "detail" | "insertText"> &
  Partial<Pick<Suggestion, "section" | "caret">> & { search?: string };

const quoted = (text: string) => JSON.stringify(text);

function keyCandidates(source: string, slot: Slot, context: CompletionContext): Candidate[] {
  const { root } = readInput(source);
  const parent = slot.path.length === 1 ? root : root && findNodeAtLocation(root, slot.path.slice(0, -1));

  // Counts a key whose value is still missing, which `properties` leaves out.
  const present = new Set(
    (parent?.type === "object" ? (parent.children ?? []) : []).flatMap(({ children: [key] = [] }) =>
      key && key.offset !== slot.start ? [String(key.value)] : [],
    ),
  );

  if (slot.path.length === 1) {
    const operation = operationOf(source, context);

    return rootKeys
      .filter((name) => !present.has(name))
      .filter((name) => (name !== "template" && name !== "object") || !operation || operation.attributes.length > 0)
      .filter((name) => name !== "template" || !operation || isTicket(operation))
      .map((name) => ({ label: name, detail: context.words.keys[name], insertText: `"${name}": ` }));
  }
  if (slot.path.length !== 2 || slot.path[0] !== "object") {
    return [];
  }

  const { catalog, use, words } = context;

  const attributes = (operationOf(source, context)?.attributes ?? []).filter(
    (attribute) => !present.has(attribute.path) && catalog.available(attribute),
  );

  function section(attribute: PlaygroundAttribute) {
    if (use.has(attribute.path)) {
      return words.usedByDraft;
    }

    return catalog.templated(attribute) ? words.inTemplate : words.common;
  }

  const order = [words.usedByDraft, words.inTemplate, words.common];

  return attributes
    .map((attribute) => ({
      label: attribute.path,
      detail: catalog.describe(attribute),
      insertText: `"${attribute.path}": `,
      section: section(attribute),
    }))
    .toSorted((left, right) => order.indexOf(left.section) - order.indexOf(right.section));
}

const isTicket = ({ attributes }: PlaygroundOperation) => attributes.some(({ path }) => path === "ticketTypeId");

function operationOf(source: string, { operations }: InputKnowledge) {
  const request = parseRequest(stringAt(readInput(source).root, "request"));

  return request && findOperation(operations, request.method, request.path);
}

async function attributeCandidates(
  attribute: PlaygroundAttribute,
  inArray: boolean,
  typed: string,
  { catalog, use, words, now }: CompletionContext,
  lookups: InputLookups,
): Promise<Candidate[]> {
  const compared = use.get(attribute.path) ?? new Set<string>();
  const absent = attribute.nullable && !inArray ? [{ label: "null", detail: words.noValue, insertText: "null" }] : [];
  const reference = referencedKind(attribute);

  if (reference === "user") {
    const users = await lookups.users(typed);

    return [
      ...users.map(({ id, username, name }) => ({
        label: username,
        detail: name,
        insertText: quoted(id),
        search: `${username} ${name} ${id}`,
      })),
      ...absent,
    ];
  }
  if (reference === "ticketType") {
    const types = await lookups.ticketTypes();

    return types.map(({ id, name }) => ({
      label: name,
      detail: "",
      insertText: quoted(id),
      search: `${name} ${id}`,
    }));
  }
  if (attribute.valueType === "BOOLEAN") {
    return [...["true", "false"].map((label) => ({ label, detail: "", insertText: label })), ...absent];
  }

  const options = catalog.values(attribute);
  if (options.length > 0) {
    const list = catalog.multiple(attribute) === true && !inArray;

    return [
      ...options
        .toSorted((left, right) => Number(compared.has(right.value)) - Number(compared.has(left.value)))
        .map(({ value, label }) => ({
          label: value,
          detail: [label, compared.has(value) && words.comparedByDraft].filter(Boolean).join(" · "),
          insertText: list ? `[${quoted(value)}]` : quoted(value),
        })),
      ...absent,
    ];
  }

  const literal = (value: string) => (attribute.valueType === "NUMBER" ? value : quoted(value));

  const samples = {
    DATE: [now.toISOString().slice(0, 10)],
    DATETIME: [now.toISOString().slice(0, 19) + "Z"],
  };

  const today =
    attribute.valueType === "DATE" || attribute.valueType === "DATETIME" ? samples[attribute.valueType] : [];

  return [
    ...[...compared].map((value) => ({ label: value, detail: words.comparedByDraft, insertText: literal(value) })),
    ...today
      .filter((value) => !compared.has(value))
      .map((value) => ({ label: value, detail: "", insertText: quoted(value) })),
    ...(attribute.valueType === "STRING" && !typed ? [{ label: '""', detail: "", insertText: '""', caret: 1 }] : []),
    ...absent,
  ];
}

async function valueCandidates(
  source: string,
  slot: Slot,
  context: CompletionContext,
  lookups: InputLookups,
): Promise<Candidate[]> {
  const [root, name, index] = slot.path;
  const { words } = context;

  if (slot.path.length === 1) {
    switch (root as RootKey) {
      case "user": {
        const users = await lookups.users(slot.typed);

        return users.map((user) => ({
          label: user.username,
          detail: user.name,
          insertText: quoted(user.username),
          search: `${user.username} ${user.name}`,
        }));
      }
      case "request": {
        const covered = new Set(coveredOperations(context.operations, context.draft));

        return context.operations
          .map((operation) => ({
            label: `${operation.method} ${operation.path}`,
            detail: "",
            insertText: quoted(sampleRequest(operation)),
            section: covered.has(operation) ? words.coveredByDraft : words.otherOperations,
          }))
          .toSorted(
            (left, right) =>
              Number(right.section === words.coveredByDraft) - Number(left.section === words.coveredByDraft),
          );
      }
      case "template": {
        const templates = await lookups.templates();

        return templates.map(({ name: label, detail }) => ({
          label,
          detail,
          insertText: quoted(label),
          search: `${label} ${detail}`,
        }));
      }
      case "object": {
        return slot.typed ? [] : [{ label: "{ }", detail: "", insertText: "{\n    \n  }", caret: 6 }];
      }
    }

    return [];
  }

  const attribute = operationOf(source, context)?.attributes.find(({ path }) => path === name);

  return root === "object" && attribute && (slot.path.length === 2 || typeof index === "number")
    ? attributeCandidates(attribute, slot.path.length === 3, slot.typed, context, lookups)
    : [];
}

/** Suggestions for the JSON of an input at the cursor. */
export async function completeInput(
  source: string,
  cursor: number,
  context: CompletionContext,
  lookups: InputLookups,
): Promise<Suggestion[]> {
  const slot = slotAt(source, cursor);
  if (!slot) {
    return [];
  }
  if (slot.path.length === 0) {
    return source.trim() ? [] : [{ label: "{ }", detail: "", insertText: "{\n  \n}", start: 0, end: cursor, caret: 4 }];
  }

  const candidates = slot.key
    ? keyCandidates(source, slot, context)
    : await valueCandidates(source, slot, context, lookups);

  const typed = slot.typed.toLowerCase();

  const matching = candidates.filter(({ label, detail, search }) =>
    (search ?? `${label} ${detail}`).toLowerCase().includes(typed),
  );

  const after = source.slice(slot.end);
  const hasColon = /^\s*:/.test(after);
  // The next property needs a comma, which is easy to forget when filling a gap.
  const comma = !slot.key && /^\s*"/.test(after) ? "," : "";

  return matching.map(({ label, detail, section, caret, insertText }) => ({
    label,
    detail,
    ...(section !== undefined && { section }),
    ...(caret !== undefined && { caret }),
    insertText: slot.key && hasColon ? insertText.replace(/: $/, "") : insertText + comma,
    start: slot.start,
    end: slot.end,
  }));
}
