import type { AppPage } from "@taskmigo/protocol";
import { z } from "zod";
import { parseReference, referencesOf, resolveReferences } from "./references.ts";

const input = z.record(z.string(), z.unknown());

const dataSource = z.strictObject({ operation: z.string(), input: input.optional() });

export const navigate = z.strictObject({ page: z.string(), params: z.record(z.string(), z.string()).default({}) });

/** Texts for each HTTP status. */
const byStatus = z.record(z.union([z.literal("default"), z.string().regex(/^[45]\d\d$/)]), z.string());

const action = z.union([
  z.strictObject({ navigate }),
  z.strictObject({
    call: z.string(),
    input: input.default({}),
    /** Leaves out every value of the form that the user did not change. */
    onlyChanged: z.boolean().default(false),
    onSuccess: z.strictObject({ navigate }).optional(),
    onError: byStatus.default({}),
  }),
  /** Calls the operation once for each selected row, after the user confirms. A failure does not stop the others. */
  z.strictObject({
    each: z.literal("$selection"),
    call: z.string(),
    input: input.default({}),
    confirm: z.strictObject({
      title: z.string(),
      description: z.string(),
      list: z.string(),
      submitLabel: z.string(),
      submittingLabel: z.string(),
    }),
    report: z.strictObject({
      done: z.string(),
      partial: z.string(),
      summary: z.string(),
      list: z.string(),
      reasons: byStatus,
    }),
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
export type BulkAction = Extract<Action, { each: string }>;
export type CallAction = Exclude<Extract<Action, { call: string }>, BulkAction>;
type Pages = AppPage["pages"];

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

/** What is known before the page reads any data: `$params.name` from the address, and `$user.id`. */
interface Known {
  params: AppPage["params"];
  user: { id: string };
}

/** Replaces the references whose value is known, and leaves the others alone. */
function withKnown<T>(value: T, known: Known): T;
function withKnown(value: unknown, known: Known): unknown {
  if (typeof value === "string") {
    const [root, name = "", ...rest] = parseReference(value) ?? [];
    if (root !== "params" && root !== "user") {
      return value;
    }
    const values: Readonly<Record<string, string>> = known[root];
    if (rest.length > 0 || !Object.hasOwn(values, name)) {
      throw new TypeError(`Unknown reference: ${value}`);
    }

    return values[name];
  }
  if (Array.isArray(value)) {
    return value.map((item: unknown) => withKnown(item, known));
  }

  return typeof value === "object" && value !== null
    ? Object.fromEntries(Object.entries(value).map(([key, item]) => [key, withKnown(item, known)]))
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

/** Refuses a page that does not exist, or parameters that its address does not have. */
export function checkNavigation({ page, params }: Navigation, pages: Pages, roots: readonly string[]) {
  checkReferences(params, roots);
  const names = [...(pages[page] ?? "").matchAll(/\{(\w+)\}/g)].map(([, name]) => name);
  if (!Object.hasOwn(pages, page) || names.toSorted().join(",") !== Object.keys(params).toSorted().join(",")) {
    throw new TypeError(`Unknown page, or wrong parameters for it: ${page}`);
  }
}

/** The address of a page of the app. */
export function addressOf({ page, params }: Navigation, pages: Pages, scope: Readonly<Record<string, unknown>> = {}) {
  const values = resolveReferences(params, scope) as Record<string, unknown>;

  return (pages[page] ?? "").replaceAll(/\{(\w+)\}/g, (_, name: string) => encodeURIComponent(String(values[name])));
}

function checkAction(entry: Action, pages: Pages, declared: ReadonlySet<string>) {
  if ("navigate" in entry) {
    checkNavigation(entry.navigate, pages, []);

    return;
  }
  checkOperation(entry.call, declared);
  if ("each" in entry) {
    checkReferences(entry.input, ["row"]);

    return;
  }
  checkReferences(entry.input, ["form"]);
  if (entry.onSuccess) {
    checkNavigation(entry.onSuccess.navigate, pages, ["result"]);
  }
}

function lookup<T>(entries: Record<string, T>, name: string, kind: string): T {
  const found = Object.hasOwn(entries, name) ? entries[name] : undefined;
  if (found === undefined) {
    throw new TypeError(`Unknown ${kind}: ${name}`);
  }

  return found;
}

export function readDefinition(page: PageFile, userId: string) {
  const {
    data,
    record: about,
    actions,
    layout,
  } = pageDefinition.parse(withKnown(page.definition, { params: page.params, user: { id: userId } }));

  const declared = new Set(page.operations);
  for (const { operation, input: values } of Object.values(data)) {
    checkOperation(operation, declared);
    checkReferences(values, []);
  }
  for (const entry of Object.values(actions)) {
    checkAction(entry, page.pages, declared);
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
