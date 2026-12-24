import { lazy } from "react";
import { z } from "zod";
import { formNote, formSection, type FormField } from "../form-fields.ts";
import { checkFormReferences } from "../form-values.ts";
import { iconName } from "../icons.ts";
import { checkPagedOperation, type AppRecord } from "../operations.ts";
import { displayText } from "../display-text.ts";
import { readPath } from "../references.ts";
import type { Block } from "../definition.ts";
import {
  callOf,
  callTexts,
  checkEvents,
  checkSource,
  translatedReference,
  component,
  translated,
  withPageRecord,
  type PageContext,
} from "./Block.tsx";

const AppForm = lazy(async () => {
  const { AppForm } = await import("../components/Form.tsx");

  return { default: AppForm };
});

const PanelForm = lazy(async () => {
  const { PanelForm } = await import("../components/PanelForm.tsx");

  return { default: PanelForm };
});

/** Checks one field and translates its texts. */
function readField(field: FormField, context: PageContext): FormField {
  const { text, template } = context;
  const label = text(field.label);
  if (field.type === "relations") {
    for (const source of Object.values(field.sources)) {
      template(source);
    }

    return {
      ...field,
      label,
      searchLabel: text(field.searchLabel),
      relations: field.relations.map(({ picker, ...item }) => {
        checkPagedOperation(picker.operation, ["search"]);

        return {
          ...item,
          label: text(item.label),
          addLabel: text(item.addLabel),
          picker: {
            operation: picker.operation,
            title: text(picker.title),
            description: text(picker.description),
            selectedLabel: text(picker.selectedLabel),
            searchLabel: text(picker.searchLabel),
            empty: text(picker.empty),
          },
        };
      }),
    };
  }
  if (field.type === "appearance") {
    return {
      ...field,
      label,
      iconLabel: text(field.iconLabel),
      icons: translated(field.icons, context),
      invalid: text(field.invalid),
      preview: text(field.preview),
      reset: text(field.reset),
    };
  }

  if (field.type === "value") {
    return {
      ...field,
      label,
      show: { ...field.show, values: translated(field.show.values, context) },
      reference: translatedReference(field.reference, context),
    };
  }

  const texts = { label, help: field.help === undefined ? undefined : text(field.help) };
  switch (field.type) {
    case "text":
    case "email": {
      return { ...field, ...texts, values: translated(field.values, context) };
    }
    case "select": {
      const { options } = field;
      const placeholder = field.placeholder === undefined ? undefined : text(field.placeholder);
      if (typeof options.data !== "object") {
        return {
          ...field,
          ...texts,
          placeholder,
          options: translated(options as Readonly<Record<string, string>>, context),
        };
      }
      const from = options as Exclude<typeof options, Record<string, string>>;
      checkSource(from.data);

      return {
        ...field,
        ...texts,
        placeholder,
        options: { ...from, loading: text(from.loading), failed: text(from.failed), empty: text(from.empty) },
      };
    }
    case "schema": {
      checkSource(field.registry);

      return { ...field, ...texts };
    }
    case "localized":
    case "dynamic": {
      return { ...field, ...texts };
    }
  }
}

/** Checks the fields of a form together with the operation that it calls. */
function readSubmit(block: Block, fields: readonly FormField[], context: PageContext) {
  const submit = callOf(block, "submit");
  if (new Set(fields.map(({ name }) => name)).size < fields.length) {
    throw new TypeError("Two fields of a form have the same name");
  }
  checkFormReferences(submit.input, fields);

  return callTexts(submit, context);
}

function translatedWorkspace({ main, aside }: { main: string; aside: string }, { text }: PageContext) {
  return { main: text(main), aside: text(aside) };
}

const buttons = { submitLabel: z.string(), submittingLabel: z.string(), cancelLabel: z.string() };

export const form = component(
  z.strictObject({
    title: z.string(),
    description: z.string().optional(),
    /** The field of the record that identifies it, shown below the title. */
    subtitle: z.string().optional(),
    icon: iconName.optional(),
    /** The field of the record whose initials are shown. */
    avatar: z.string().optional(),
    ...buttons,
    failed: z.string().optional(),
    review: z.string().optional(),
    sections: z.array(formSection).min(1),
    /** Puts one section beside the texts that are written as Markdown. The texts name both areas. */
    workspace: z.strictObject({ main: z.string(), aside: z.string() }).optional(),
  }),
  ({ sections, workspace, icon, subtitle, avatar, ...texts }, context, block) => {
    const { text, template, pages, locale } = context;
    const { cancel } = block.on;
    checkEvents(block, ["submit", "cancel"]);
    if (!cancel || "call" in cancel) {
      throw new TypeError("Form needs an action that leaves it on cancel");
    }

    const submit = readSubmit(
      block,
      sections.flatMap((section) => section.fields),
      context,
    );

    const optional = (value: string | undefined) => (value === undefined ? undefined : template(value));
    const title = template(texts.title);
    const description = optional(texts.description);
    const review = optional(texts.review);

    const content = {
      submitLabel: text(texts.submitLabel),
      submittingLabel: text(texts.submittingLabel),
      cancelLabel: text(texts.cancelLabel),
      failed: texts.failed === undefined ? undefined : text(texts.failed),
      icon,
      workspace: workspace && translatedWorkspace(workspace, context),
      template,
      sections: sections.map((section) => ({
        ...section,
        title: section.title === undefined ? undefined : text(section.title),
        description: section.description === undefined ? undefined : text(section.description),
        fields: section.fields.map((field) => readField(field, context)),
      })),
      submit,
      cancel,
      pages,
    };

    const render = (record?: AppRecord) => {
      const values = record ?? {};

      const read = (path: string | undefined) =>
        path === undefined ? undefined : (displayText(readPath(values, path), locale) ?? "—");

      return (
        <AppForm
          {...content}
          title={title(values)}
          description={description?.(values)}
          review={review?.(values)}
          subtitle={read(subtitle)}
          avatar={read(avatar)}
          record={record}
        />
      );
    };

    return block.source ? withPageRecord(block, render) : render();
  },
  ["data", "actions"],
);

export const panelForm = component(
  z.strictObject({
    title: z.string(),
    ...buttons,
    failed: z.string().optional(),
    fields: formSection.shape.fields,
    notes: z.array(formNote).default([]),
  }),
  ({ title, fields, notes, submitLabel, submittingLabel, cancelLabel, failed }, context, block) => {
    const { text, template, pages } = context;
    checkEvents(block, ["submit"]);
    const submit = readSubmit(block, fields, context);

    const content = {
      title: text(title),
      submitLabel: text(submitLabel),
      submittingLabel: text(submittingLabel),
      cancelLabel: text(cancelLabel),
      failed: failed === undefined ? undefined : text(failed),
      fields: fields.map((field) => readField(field, context)),
      notes: notes.map((note) => ({ ...note, text: text(note.text) })),
      submit,
      pages,
      template,
    };

    return withPageRecord(block, (record) => <PanelForm {...content} record={record} />);
  },
  ["data", "actions"],
);
