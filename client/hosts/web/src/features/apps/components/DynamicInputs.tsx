"use client";

import { FormInput, FormSelectTrigger } from "@taskmigo/ui/Form";
import { Label } from "@taskmigo/ui/Label";
import { MarkdownEditor } from "@taskmigo/ui/Markdown";
import { MultiSelect } from "@taskmigo/ui/MultiSelect";
import { Select, SelectContent, SelectItem, SelectValue } from "@taskmigo/ui/Select";
import { useLocale, useTranslations } from "next-intl";
import { displayText } from "../display-text.ts";
import {
  allowsMultiple,
  inputText,
  optionsOf,
  optionText,
  type DynamicValues,
  type ValueDefinition,
} from "../dynamic-values.ts";

const inputTypes = {
  NUMBER: "number",
  DATE: "date",
  DATETIME: "datetime-local",
  BOOLEAN: "text",
  ENUM: "text",
  STRING: "text",
  UUID: "text",
} as const;

function lengthLimit({ constraints }: ValueDefinition, name: string) {
  const value = constraints?.[name];

  return typeof value === "number" ? value : undefined;
}

interface InputProperties {
  definition: ValueDefinition;
  label: string;
  value: DynamicValues[string];
  disabled: boolean;
  onChange: (value: DynamicValues[string]) => void;
}

function ChoiceInput({ definition, label, value, disabled, onChange }: InputProperties) {
  const t = useTranslations("components.values");
  const locale = useLocale();
  const name = "field:" + definition.key;

  const options =
    definition.dataType === "BOOLEAN"
      ? [
          { value: "true", label: t("yes") },
          { value: "false", label: t("no") },
        ]
      : optionsOf(definition).map(({ key }) => ({ value: key, label: optionText(definition, key, locale) }));

  if (allowsMultiple(definition)) {
    return (
      <MultiSelect
        id={name}
        name={name}
        options={options}
        defaultValue={[...value]}
        onValueChange={onChange}
        placeholder={t("chooseValues")}
        required={definition.required}
        disabled={disabled}
      />
    );
  }

  return (
    <Select
      items={[{ value: "", label: t("chooseValue") }, ...options]}
      name={name}
      required={definition.required}
      value={String(value)}
      onValueChange={(next) => onChange(next ?? "")}
      disabled={disabled}
    >
      <FormSelectTrigger id={name} aria-label={label}>
        <SelectValue placeholder={t("chooseValue")} />
      </FormSelectTrigger>
      <SelectContent>
        <SelectItem value="" disabled={definition.required}>
          {t("chooseValue")}
        </SelectItem>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function PlainInput({ definition, value, disabled, onChange }: Omit<InputProperties, "label">) {
  const { key, dataType, required, constraints } = definition;
  const name = "field:" + key;

  return (
    <FormInput
      id={name}
      name={name}
      type={inputTypes[dataType]}
      value={String(value)}
      disabled={disabled}
      required={required}
      step={dataType === "NUMBER" || dataType === "DATETIME" ? "any" : undefined}
      min={inputText(definition, constraints?.["minimum"]) || undefined}
      max={inputText(definition, constraints?.["maximum"]) || undefined}
      minLength={lengthLimit(definition, "minLength")}
      maxLength={lengthLimit(definition, "maxLength")}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}

/** One typed input for each definition. */
export function DynamicInputs({
  definitions,
  values,
  markdown = false,
  disabled,
  onChange,
}: {
  definitions: readonly ValueDefinition[];
  values: DynamicValues;
  /** Edits the texts as Markdown. */
  markdown?: boolean;
  disabled: boolean;
  onChange: (key: string, value: DynamicValues[string]) => void;
}) {
  const locale = useLocale();

  return definitions.map((definition) => {
    const { key, labels, dataType, required } = definition;
    const label = displayText(labels, locale) ?? key;
    const value = values[key] ?? (allowsMultiple(definition) ? [] : "");
    const change = (next: DynamicValues[string]) => onChange(key, next);

    if (markdown) {
      return (
        <div key={key} className="h-full min-w-0" inert={disabled}>
          <input type="hidden" name={"field:" + key} value={String(value)} />
          <MarkdownEditor label={label} value={String(value)} onChange={change} required={required} />
        </div>
      );
    }

    return (
      <div key={key} className="min-w-0 space-y-2">
        <Label htmlFor={"field:" + key}>{label}</Label>
        {dataType === "BOOLEAN" || dataType === "ENUM" ? (
          <ChoiceInput definition={definition} label={label} value={value} disabled={disabled} onChange={change} />
        ) : (
          <PlainInput definition={definition} value={value} disabled={disabled} onChange={change} />
        )}
      </div>
    );
  });
}
