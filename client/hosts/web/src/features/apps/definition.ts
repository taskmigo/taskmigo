import type { AppPage } from "@taskmigo/protocol";
import { z } from "zod";
import { parseReference, referencesOf, resolveReferences } from "./references.ts";

const input = z.record(z.string(), z.unknown());

const dataSource = z.strictObject({ operation: z.string(), input: input.optional() });

const navigate = z.strictObject({ page: z.string(), params: z.record(z.string(), z.string()).default({}) });

const action = z.union([
  z.strictObject({ navigate }),
  z.strictObject({
    call: z.string(),
    input: input.default({}),
    onSuccess: z.strictObject({ navigate }).optional(),
    /** The message for each HTTP status. */
    onError: z.record(z.union([z.literal("default"), z.string().regex(/^[45]\d\d$/)]), z.string()).default({}),
  }),
]);

const block = z.strictObject({
  component: z.string(),
  data: z
    .string()
    .regex(/^\$data\.\w+$/)
    .optional(),
  props: z.record(z.string(), z.unknown()).default({}),
  /** The action that each event of the component starts. */
  on: z.record(z.string(), z.string()).default({}),
});

const layoutBlock = block.extend({ slots: z.record(z.string(), z.array(block)).default({}) });

/** The one record that a page is about. The page waits for it, and is named after it. */
const record = z.strictObject({
  data: block.shape.data.unwrap(),
  title: z.string(),
  loading: z.string(),
  failed: z.string(),
  unavailable: z.strictObject({ title: z.string(), description: z.string() }),
});

/** The parts of a page file that this host understands. An unknown key is an error, never ignored. */
const pageDefinition = z.strictObject({
  data: z.record(z.string(), dataSource).default({}),
  record: record.optional(),
  actions: z.record(z.string(), action).default({}),
  layout: z.array(layoutBlock).min(1),
});

export type DataSource = z.infer<typeof dataSource>;
export type Action = z.infer<typeof action>;
export type Navigation = z.infer<typeof navigate>;
export type CallAction = Extract<Action, { call: string }>;

/** A block whose references to data and actions are replaced by what they point to. */
export interface Block {
  component: string;
  props: Record<string, unknown>;
  source: DataSource | undefined;
  /** The data is the record that the page is about. */
  aboutRecord: boolean;
  on: Record<string, Action>;
  slots: Record<string, Block[]>;
}

type PageFile = Pick<AppPage, "definition" | "operations" | "pages" | "params">;

/** Replaces `$params.name` by the value that the address has for it, and leaves the other references alone. */
function withParameters<T>(value: T, parameters: AppPage["params"]): T;
function withParameters(value: unknown, parameters: AppPage["params"]): unknown {
  if (typeof value === "string") {
    const [root, name = "", ...rest] = parseReference(value) ?? [];
    if (root !== "params") {
      return value;
    }
    if (rest.length > 0 || !Object.hasOwn(parameters, name)) {
      throw new TypeError(`Unknown parameter: ${value}`);
    }

    return parameters[name];
  }
  if (Array.isArray(value)) {
    return value.map((item: unknown) => withParameters(item, parameters));
  }

  return typeof value === "object" && value !== null
    ? Object.fromEntries(Object.entries(value).map(([key, item]) => [key, withParameters(item, parameters)]))
    : value;
}

function checkOperation(operation: string, declared: ReadonlySet<string>) {
  if (!declared.has(operation)) {
    throw new TypeError(`The manifest does not declare the operation ${operation}`);
  }
}

/** Refuses a reference that starts with anything but the given names. */
export function checkReferences(value: unknown, roots: readonly string[]) {
  const known = new Set(roots);
  for (const text of referencesOf(value)) {
    const root = parseReference(text)?.[0];
    if (root === undefined || !known.has(root)) {
      throw new TypeError(`Unknown reference: ${text}`);
    }
  }
}

function checkNavigation({ page, params }: Navigation, pages: AppPage["pages"], roots: readonly string[]) {
  checkReferences(params, roots);
  const names = [...(pages[page] ?? "").matchAll(/\{(\w+)\}/g)].map(([, name]) => name);
  if (!Object.hasOwn(pages, page) || names.toSorted().join(",") !== Object.keys(params).toSorted().join(",")) {
    throw new TypeError(`Unknown page, or wrong parameters for it: ${page}`);
  }
}

/** The address of a page of the app. */
export function addressOf({ page, params }: Navigation, pages: AppPage["pages"], result?: unknown) {
  const values = resolveReferences(params, { result }) as Record<string, unknown>;

  return (pages[page] ?? "").replaceAll(/\{(\w+)\}/g, (_, name: string) => encodeURIComponent(String(values[name])));
}

function lookup<T>(entries: Record<string, T>, name: string, kind: string): T {
  const found = Object.hasOwn(entries, name) ? entries[name] : undefined;
  if (found === undefined) {
    throw new TypeError(`Unknown ${kind}: ${name}`);
  }

  return found;
}

export function readDefinition(page: PageFile) {
  const { data, record: about, actions, layout } = pageDefinition.parse(withParameters(page.definition, page.params));
  const declared = new Set(page.operations);
  for (const { operation, input: values } of Object.values(data)) {
    checkOperation(operation, declared);
    checkReferences(values, []);
  }
  for (const entry of Object.values(actions)) {
    if ("navigate" in entry) {
      checkNavigation(entry.navigate, page.pages, []);
    } else {
      checkOperation(entry.call, declared);
      checkReferences(entry.input, ["form"]);
      if (entry.onSuccess) {
        checkNavigation(entry.onSuccess.navigate, page.pages, ["result"]);
      }
    }
  }

  const sourceOf = (name: string) => lookup(data, name.slice("$data.".length), "data source");

  const connect = ({ component, data: name, props, on }: z.infer<typeof block>): Block => ({
    component,
    props,
    source: name === undefined ? undefined : sourceOf(name),
    aboutRecord: name !== undefined && name === about?.data,
    on: Object.fromEntries(Object.entries(on).map(([event, target]) => [event, lookup(actions, target, "action")])),
    slots: {},
  });

  return {
    record: about && { ...about, source: sourceOf(about.data) },
    blocks: layout.map((item) => ({
      ...connect(item),
      slots: Object.fromEntries(
        Object.entries(item.slots).map(([slot, blocks]) => [slot, blocks.map((child) => connect(child))]),
      ),
    })),
  };
}

export type RecordDefinition = NonNullable<ReturnType<typeof readDefinition>["record"]>;
