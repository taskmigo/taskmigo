"use client";

import { FormInput, FormSelectTrigger } from "@taskmigo/ui/Form";
import { Label } from "@taskmigo/ui/Label";
import { Select, SelectContent, SelectItem, SelectValue } from "@taskmigo/ui/Select";
import { MarkdownEditor } from "@taskmigo/ui/Markdown";
import { MultiSelect } from "@taskmigo/ui/MultiSelect";
import { useTranslations } from "next-intl";
import { DateTimeInput } from "#/features/account/time-zone/DateTimeInput.tsx";
import { useLabel } from "#/features/ticketing/labels/use-label.ts";
import { isMarkdownDescription } from "#/features/ticketing/model.ts";
import {
  allowsMultiple,
  dateTimeLimits,
  enumOptions,
  optionText,
  type TemplateField,
  type TicketValues,
} from "./ticket-form-values";

function inputType(field: TemplateField) {
  switch (field.dataType) {
    case "NUMBER": {
      return "number";
    }
    case "DATE": {
      return "date";
    }
    case "BOOLEAN":
    case "DATETIME":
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

  return typeof value === "number" || typeof value === "string" ? value : undefined;
}

/** The controls of the Ticket Fields in a Template; the description has its own place, so `markdown` picks one part. */
export function TicketFieldInputs({
  fields,
  values,
  onChange,
  markdown = false,
  disabled = false,
}: {
  fields: TemplateField[];
  values: TicketValues["fields"];
  onChange: (key: string, value: string | readonly string[]) => void;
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
      const id = "field:" + field.key;
      const value = values[field.key];
      const change = (next: string | readonly string[]) => onChange(field.key, next);

      if (allowsMultiple(field)) {
        return (
          <div key={field.key} className="min-w-0 space-y-2">
            <Label htmlFor={id}>{label(field.labels)}</Label>
            <MultiSelect
              id={id}
              options={choices(field)}
              value={typeof value === "object" ? value : []}
              onChange={change}
              placeholder={t("chooseValues")}
              required={field.required}
              disabled={disabled}
            />
          </div>
        );
      }
      const text = typeof value === "string" ? value : "";
      if (markdown) {
        return (
          <div key={field.key} className="h-full min-w-0" inert={disabled}>
            <MarkdownEditor label={label(field.labels)} value={text} onChange={change} required={field.required} />
          </div>
        );
      }
      if (field.dataType === "DATETIME") {
        return (
          <DateTimeInput
            key={field.key}
            label={label(field.labels)}
            value={text}
            onChange={change}
            required={field.required}
            disabled={disabled}
            {...dateTimeLimits(field)}
          />
        );
      }
      const options = choices(field);
      const selection = field.dataType === "BOOLEAN" || field.dataType === "ENUM";

      return (
        <div key={field.key} className="min-w-0 space-y-2">
          <Label htmlFor={id}>{label(field.labels)}</Label>
          {selection ? (
            <Select
              items={[{ value: "", label: t("chooseValue") }, ...options]}
              required={field.required}
              value={text}
              disabled={disabled}
              onValueChange={(next) => change(next ?? "")}
            >
              <FormSelectTrigger id={id}>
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
              id={id}
              type={inputType(field)}
              value={text}
              disabled={disabled}
              onChange={(event) => change(event.target.value)}
              required={field.required}
              step={field.dataType === "NUMBER" ? "any" : undefined}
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
