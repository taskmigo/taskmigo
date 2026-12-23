"use client";

import { FormInput, FormSelectTrigger } from "@taskmigo/ui/Form";
import { Label } from "@taskmigo/ui/Label";
import { Select, SelectContent, SelectItem, SelectValue } from "@taskmigo/ui/Select";
import { MarkdownEditor } from "@taskmigo/ui/Markdown";
import { MultiSelect } from "@taskmigo/ui/MultiSelect";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useLabel } from "#/features/ticketing/labels/use-label.ts";
import { isMarkdownDescription } from "#/features/ticketing/model.ts";
import {
  allowsMultiple,
  enumOptions,
  fieldInputValue,
  optionText,
  selectedKeys,
  type TemplateField,
} from "./ticket-form-values";

function inputType(field: TemplateField) {
  switch (field.dataType) {
    case "NUMBER": {
      return "number";
    }
    case "DATE": {
      return "date";
    }
    case "DATETIME": {
      return "datetime-local";
    }
    case "BOOLEAN":
    case "ENUM":
    case "STRING":
    case "UUID": {
      return "text";
    }
  }
}

function numericConstraint(field: TemplateField, name: string) {
  const value = field.constraints?.[name];

  return typeof value === "number" ? value : undefined;
}

function rangeConstraint(field: TemplateField, name: string) {
  const value = field.constraints?.[name];

  return typeof value === "number" || typeof value === "string" ? fieldInputValue(field, value) : undefined;
}

function MarkdownField({
  field,
  initialValue,
  disabled,
}: {
  field: TemplateField;
  initialValue: string;
  disabled: boolean;
}) {
  const label = useLabel();
  const [value, setValue] = useState(initialValue);

  return (
    <div className="h-full min-w-0" inert={disabled}>
      <input type="hidden" name={"field:" + field.key} value={value} />
      <MarkdownEditor label={label(field.labels)} value={value} onChange={setValue} required={field.required} />
    </div>
  );
}

export function TicketFieldInputs({
  fields,
  values,
  markdown = false,
  disabled = false,
}: {
  fields: TemplateField[];
  values?: Record<string, unknown> | undefined;
  markdown?: boolean;
  disabled?: boolean;
}) {
  const t = useTranslations("tickets.fields");
  const label = useLabel();

  const choices = (field: TemplateField) =>
    field.dataType === "BOOLEAN"
      ? [
          { value: "true", label: t("yes") },
          { value: "false", label: t("no") },
        ]
      : enumOptions(field).map(({ key }) => ({ value: key, label: optionText(field, key, label) }));

  return fields
    .filter((field) => isMarkdownDescription(field) === markdown)
    .map((field) => {
      const name = "field:" + field.key;
      const initialValue = fieldInputValue(field, values?.[field.key]);
      if (markdown) {
        return <MarkdownField key={field.key} field={field} initialValue={initialValue} disabled={disabled} />;
      }
      if (allowsMultiple(field)) {
        return (
          <div key={field.key} className="min-w-0 space-y-2">
            <Label htmlFor={name}>{label(field.labels)}</Label>
            {/* Marks the control as rendered, so that an empty selection reads as a deliberate clear. */}
            <input type="hidden" name={name} value="" />
            <MultiSelect
              id={name}
              name={name}
              options={choices(field)}
              defaultValue={selectedKeys(values?.[field.key])}
              placeholder={t("chooseValues")}
              required={field.required}
              disabled={disabled}
            />
          </div>
        );
      }
      const options = choices(field);
      const selection = field.dataType === "BOOLEAN" || field.dataType === "ENUM";

      return (
        <div key={field.key} className="min-w-0 space-y-2">
          <Label htmlFor={name}>{label(field.labels)}</Label>
          {selection ? (
            <Select
              items={[{ value: "", label: t("chooseValue") }, ...options]}
              name={name}
              required={field.required}
              defaultValue={initialValue}
              disabled={disabled}
            >
              <FormSelectTrigger id={name}>
                <SelectValue placeholder={t("chooseValue")} />
              </FormSelectTrigger>
              <SelectContent>
                <SelectItem value="" disabled={field.required}>
                  {t("chooseValue")}
                </SelectItem>
                {options.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : (
            <FormInput
              id={name}
              name={name}
              type={inputType(field)}
              defaultValue={initialValue}
              disabled={disabled}
              required={field.required}
              step={field.dataType === "NUMBER" || field.dataType === "DATETIME" ? "any" : undefined}
              min={rangeConstraint(field, "minimum")}
              max={rangeConstraint(field, "maximum")}
              minLength={numericConstraint(field, "minLength")}
              maxLength={numericConstraint(field, "maxLength")}
            />
          )}
        </div>
      );
    });
}
