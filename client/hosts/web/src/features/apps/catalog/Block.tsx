import type { Locale } from "next-intl";
import { createElement, Fragment, type ReactNode } from "react";
import { z } from "zod";
import type { BadgeStyle } from "../components/StatusBadge.tsx";
import type { Reference } from "../components/table-schema.ts";
import { checkReferences, type Block, type CallAction, type DataSource } from "../definition.ts";
import { checkOperation, type AppRecord } from "../operations.ts";
import { LoadRecord, WithRecord } from "../RecordPage.tsx";
import type { Template } from "../text.ts";

export interface PageContext {
  userId: string;
  locale: Locale;
  /** The address of each page of the app. */
  pages: Readonly<Record<string, string>>;
  /** The page is about one record. */
  hasRecord: boolean;
  /** Names what the browser keeps for this page and user. */
  storageKey: string;
  /** Turns a text of the app into what the user reads. */
  text: (value: string) => string;
  /** Prepares a text whose `{name}` parts come from a record. */
  template: (value: string) => Template;
  /** Draws a block inside another one. */
  renderBlock: (block: Block) => ReactNode;
}

export interface CatalogEntry {
  /** Checks the props of a block and returns what draws it. Throws when the block is wrong. */
  render: (block: Block, context: PageContext) => ReactNode;
  /** What a block may have besides props. */
  accepts: readonly ("data" | "actions" | "slots")[];
}

export function component<S extends z.ZodType>(
  schema: S,
  render: (properties: z.output<S>, context: PageContext, block: Block) => ReactNode,
  accepts: CatalogEntry["accepts"] = [],
): CatalogEntry {
  return { render: (block, context) => render(schema.parse(block.props), context, block), accepts };
}

/** Checks a data source that a component reads as it is. */
export function checkSource({ operation, input }: DataSource) {
  checkReferences(input, []);
  checkOperation(operation, Object.keys(input ?? {}));
}

type RenderRecord = (record: AppRecord) => ReactNode;

/** Draws a block with the record of the page, or with a record that the block reads itself. */
export function withRecord({ source, aboutRecord }: Block, render: RenderRecord) {
  if (!source) {
    throw new TypeError("This component needs data");
  }
  checkSource(source);

  return aboutRecord ? <WithRecord>{render}</WithRecord> : <LoadRecord source={source}>{render}</LoadRecord>;
}

/** Draws a block that only works with the record that the page is about. */
export function withPageRecord({ aboutRecord }: Block, render: RenderRecord) {
  if (!aboutRecord) {
    throw new TypeError("This component needs the record of the page as its data");
  }

  return <WithRecord>{render}</WithRecord>;
}

export function translated(texts: Readonly<Record<string, string>>, { text }: PageContext) {
  return Object.fromEntries(Object.entries(texts).map(([key, value]) => [key, text(value)]));
}

export function translatedBadge({ values, tones }: BadgeStyle, context: PageContext): BadgeStyle {
  return { values: translated(values, context), tones };
}

/** Checks how a value names another record, and translates the text for a missing one. */
export function translatedReference(reference: Reference | undefined, { text }: PageContext) {
  if (reference) {
    checkSource(reference.data);
  }

  return reference && { ...reference, missing: text(reference.missing) };
}

/** Draws the blocks of the slots that a component has. */
export function slotsOf<N extends string>(
  { component: name, slots }: Block,
  names: readonly N[],
  context: PageContext,
) {
  const known = new Set<string>(names);
  if (Object.keys(slots).some((slot) => !known.has(slot))) {
    throw new TypeError(`${name} only has the slots ${names.join(", ")}`);
  }

  return Object.fromEntries(
    names.map((slot) => {
      const blocks = slots[slot];

      return [slot, blocks && createElement(Fragment, undefined, ...blocks.map((item) => context.renderBlock(item)))];
    }),
  ) as Partial<Record<N, ReactNode>>;
}

/** Translates the texts of an action that calls an operation, and checks its input names. */
export function callTexts(action: CallAction, context: PageContext): CallAction {
  const { text } = context;
  const { confirm, onSuccess } = action;
  checkOperation(action.call, Object.keys(action.input));

  return {
    ...action,
    confirm: confirm && {
      ...confirm,
      title: text(confirm.title),
      description: text(confirm.description),
      submitLabel: text(confirm.submitLabel),
      submittingLabel: text(confirm.submittingLabel),
      cancelLabel: text(confirm.cancelLabel),
    },
    onSuccess: { ...onSuccess, message: onSuccess.message === undefined ? undefined : text(onSuccess.message) },
    onError: translated(action.onError, context),
  };
}

/** The operation that an event of a component calls. */
export function callOf(block: Block, event: string): CallAction {
  const action = block.on[event];
  if (!action || !("call" in action) || "each" in action) {
    throw new TypeError(`${block.component} needs an action that calls an operation on ${event}`);
  }

  return action;
}

/** Refuses events that a component does not have. */
export function checkEvents({ component: name, on }: Block, events: readonly string[]) {
  const known = new Set(events);
  const unknown = Object.keys(on).find((event) => !known.has(event));
  if (unknown !== undefined) {
    throw new TypeError(`${name} has no event ${unknown}`);
  }
}
