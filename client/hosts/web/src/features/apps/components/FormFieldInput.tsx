"use client";

import { FormInput, FormSelectTrigger, LockedInput } from "@taskmigo/ui/Form";
import { Label } from "@taskmigo/ui/Label";
import { Select, SelectContent, SelectItem, SelectValue } from "@taskmigo/ui/Select";
import { useLocale } from "next-intl";
import { displayText } from "../display-text.ts";
import type { DynamicValues } from "../dynamic-values.ts";
import { choiceSource, type FieldOf, type FormField } from "../form-fields.ts";
import {
  appearanceOf,
  definitionsOf,
  dynamicOf,
  labelsOf,
  readChoices,
  readInherited,
  relationsOf,
  schemaOf,
  textOf,
  type FormSource,
  type FormValue,
  type FormValues,
} from "../form-values.ts";
import type { AppRecord } from "../operations.ts";
import { readPath } from "../references.ts";
import type { Template } from "../text.ts";
import { AppearanceField } from "./AppearanceField.tsx";
import { DynamicInputs } from "./DynamicInputs.tsx";
import { LabelEditor } from "./localized/LabelEditor.tsx";
import { RelationsField } from "./RelationsField.tsx";
import { SchemaField } from "./schema/SchemaField.tsx";
import { ReferencedValue } from "./TableCells.tsx";
import { useReferences } from "./use-references.ts";
import { Value } from "./Value.tsx";

/** What every input of a form knows about it. */
export interface FormState {
  id: string;
  fields: readonly FormField[];
  source: FormSource;
  /** The record as the page shows it now, which can be newer than the one that the form started with. */
  shown: AppRecord;
  values: FormValues;
  disabled: boolean;
  template: (text: string) => Template;
  change: (field: FormField, value: FormValue | ((current: FormValue | undefined) => FormValue)) => void;
}

function Help({ id, text }: { id: string; text: string | undefined }) {
  return (
    text !== undefined && (
      <p id={id} className="text-sm text-muted-foreground">
        {text}
      </p>
    )
  );
}

function FieldLabel({ id, field }: { id: string; field: FieldOf<"text" | "email" | "select"> }) {
  return (
    <Label htmlFor={id} className={field.required ? "after:text-destructive after:content-['*']" : undefined}>
      {field.label}
    </Label>
  );
}

function TextInput({ id, field, state }: { id: string; field: FieldOf<"text" | "email">; state: FormState }) {
  const { help, readOnly, type, required, pattern, maxLength, values } = field;
  const value = textOf(state.values[field.name]);
  const described = help === undefined ? {} : { "aria-describedby": id + "-help" };

  return (
    <div className="min-w-0 space-y-2">
      <FieldLabel id={id} field={field} />
      {readOnly ? (
        <LockedInput id={id} type={type} value={values[value] ?? value} {...described} />
      ) : (
        <FormInput
          id={id}
          name={field.name}
          type={type}
          value={value}
          required={required}
          pattern={pattern}
          maxLength={maxLength}
          disabled={state.disabled}
          autoComplete="off"
          {...described}
          onChange={(event) => state.change(field, event.target.value)}
        />
      )}
      <Help id={id + "-help"} text={help} />
    </div>
  );
}

function SelectInput({ id, field, state }: { id: string; field: FieldOf<"select">; state: FormState }) {
  const locale = useLocale();
  const from = choiceSource(field);
  const value = textOf(state.values[field.name]);
  const records = state.source.choices?.get(field.name) ?? [];

  const show = (record: AppRecord, surface?: "popover") =>
    from && (
      <Value
        record={record}
        spec={{ field: from.label, format: from.format, values: {}, tones: {}, color: "color", icon: "icon" }}
        {...(surface && { surface })}
      />
    );

  const options = from
    ? records.map((record) => ({
        value: String(record["id"]),
        label: displayText(readPath(record, from.label), locale) ?? "—",
        node: show(record),
        item: show(record, "popover"),
      }))
    : Object.entries(field.options as Record<string, string>).map(([key, label]) => ({
        value: key,
        label,
        node: label,
        item: label,
      }));

  const chosen = options.find((option) => option.value === value);

  return (
    <div className="min-w-0 space-y-2">
      <FieldLabel id={id} field={field} />
      <Select
        items={options.map((option) => ({ value: option.value, label: option.label }))}
        value={value}
        name={field.name}
        required={field.required}
        disabled={state.disabled}
        onValueChange={(next) => state.change(field, next ?? "")}
      >
        <FormSelectTrigger
          id={id}
          className="bg-background dark:bg-background dark:hover:bg-background"
          {...(field.help !== undefined && { "aria-describedby": id + "-help" })}
        >
          <SelectValue>{chosen?.node ?? field.placeholder}</SelectValue>
        </FormSelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.item}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Help id={id + "-help"} text={field.help} />
    </div>
  );
}

/** The inputs that the definitions of a record ask for. Texts that are written as Markdown stand elsewhere. */
export function DynamicFields({
  field,
  state,
  markdown = false,
}: {
  field: FieldOf<"dynamic">;
  state: FormState;
  markdown?: boolean;
}) {
  const written = new Set(field.markdown);

  const definitions = definitionsOf(field, state.fields, state.values, state.source).filter(
    ({ key, dataType }) => (dataType === "STRING" && written.has(key)) === markdown,
  );

  return (
    <DynamicInputs
      definitions={definitions}
      values={dynamicOf(state.values[field.name])}
      markdown={markdown}
      disabled={state.disabled}
      onChange={(key, value) =>
        state.change(field, (current): DynamicValues => ({ ...dynamicOf(current), [key]: value }))
      }
    />
  );
}

/** Whether a dynamic field has a text for the main area. */
export function hasMarkdown(field: FormField, state: Pick<FormState, "fields" | "values" | "source">) {
  if (field.type !== "dynamic") {
    return false;
  }
  const written = new Set(field.markdown);

  return definitionsOf(field, state.fields, state.values, state.source).some(
    ({ key, dataType }) => dataType === "STRING" && written.has(key),
  );
}

/** A value that stands among the inputs, but cannot be changed. */
function ShownValue({ field, record }: { field: FieldOf<"value">; record: AppRecord }) {
  const references = useReferences([{ field: field.show.field, reference: field.reference }]);

  return (
    <div className="min-w-0 space-y-2">
      <p className="text-sm font-medium">{field.label}</p>
      {field.reference ? (
        <ReferencedValue
          spec={field.show}
          reference={field.reference}
          record={record}
          references={references}
          surface="card"
        />
      ) : (
        <Value record={record} spec={field.show} surface="card" />
      )}
    </div>
  );
}

/** Draws the input of any field that a page file can ask for. */
export function FormFieldInput({ field, state }: { field: FormField; state: FormState }) {
  const locale = useLocale();
  const id = `${state.id}-${field.name}`;
  const value = state.values[field.name];
  const record = state.source.record ?? {};

  switch (field.type) {
    case "text":
    case "email": {
      return <TextInput id={id} field={field} state={state} />;
    }
    case "select": {
      return <SelectInput id={id} field={field} state={state} />;
    }
    case "value": {
      return <ShownValue field={field} record={state.shown} />;
    }
    case "localized": {
      const subject = field.subject === undefined ? "" : textOf(state.values[field.subject]);

      return (
        <div className="space-y-4">
          <LabelEditor
            label={field.label}
            fieldKey={subject}
            targets={[{ id: field.name, labels: labelsOf(value) }]}
            disabled={state.disabled}
            onChange={([edited]) => {
              if (edited) {
                state.change(field, edited.labels);
              }
            }}
          />
          <Help id={id + "-help"} text={field.help} />
        </div>
      );
    }
    case "appearance": {
      return (
        <AppearanceField
          id={id}
          field={field}
          title={displayText(readPath(state.shown, field.title), locale) ?? "—"}
          value={appearanceOf(value)}
          disabled={state.disabled}
          onChange={(next) => state.change(field, next)}
        />
      );
    }
    case "dynamic": {
      return <DynamicFields field={field} state={state} />;
    }
    case "schema": {
      return (
        <SchemaField
          source={field.registry}
          value={schemaOf(value)}
          disabled={state.disabled}
          onChange={(next) => state.change(field, next)}
        />
      );
    }
    case "relations": {
      return (
        <RelationsField
          label={field.label}
          searchLabel={field.searchLabel}
          sourceLabels={Object.fromEntries(
            Object.entries(field.sources).map(([kind, text]) => [kind, state.template(text)]),
          )}
          relations={field.relations.map(({ assigned, inherited, ...relation }) => ({
            ...relation,
            original: readChoices(record, assigned),
            inherited: readInherited(record, inherited),
          }))}
          value={relationsOf(value)}
          onChange={(next) => state.change(field, next)}
        />
      );
    }
  }
}
