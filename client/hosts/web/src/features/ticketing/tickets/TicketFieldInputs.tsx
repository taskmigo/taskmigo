"use client";

import { FormInput, FormSelectTrigger } from "@taskmigo/ui/Form";
import { Label } from "@taskmigo/ui/Label";
import { Select, SelectContent, SelectItem, SelectValue } from "@taskmigo/ui/Select";
import { MarkdownEditor } from "@taskmigo/ui/Markdown";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useTimeZoneInstants } from "#/internal/runtime/timezone/UseTimezone.tsx";
import { DateTimeField } from "./DateTimeField";
import { isMarkdownDescription } from "#/features/ticketing/model.ts";
import { enumOptions, fieldInputValue, unresolvedInstant, type TemplateField } from "./ticket-form-values";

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

function optionLabel(field: TemplateField, option: string, t: ReturnType<typeof useTranslations<"tickets.fields">>) {
  if (field.dataType === "BOOLEAN") {
    return option === "true" ? t("yes") : t("no");
  }

  return option;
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
  const [value, setValue] = useState(initialValue);

  return (
    <div className="h-full min-w-0" inert={disabled}>
      <input type="hidden" name={"field:" + field.key} value={value} />
      <MarkdownEditor label={field.label} value={value} onChange={setValue} required={field.required} />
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
  const zoneText = useTranslations("timezone");
  const dateTimeFields = markdown ? [] : fields.filter((field) => field.dataType === "DATETIME");
  const [pinnedZone, setPinnedZone] = useState<string>();

  const { zone, preference, resource } = useTimeZoneInstants(
    dateTimeFields.map((field) => {
      const value = values?.[field.key];

      return typeof value === "string" ? value : undefined;
    }),
    pinnedZone,
  );

  if (!pinnedZone && zone) {
    setPinnedZone(zone);
  }

  return fields
    .filter((field) => isMarkdownDescription(field) === markdown)
    .map((field) => {
      const name = "field:" + field.key;
      const initialValue = fieldInputValue(field, values?.[field.key]);
      if (field.dataType === "DATETIME") {
        const initial = initialValue ? resource.data?.[initialValue] : undefined;
        if (!zone || (initialValue && !initial)) {
          return (
            <div key={field.key} className="space-y-2">
              <Label>{field.label}</Label>
              <p role="status">
                {preference.isError || resource.isError ? zoneText("resolveFailed") : zoneText("loading")}
              </p>
              <input type="hidden" name={name} value={unresolvedInstant} />
            </div>
          );
        }

        return (
          <DateTimeField
            key={field.key}
            name={name}
            label={field.label}
            original={initialValue}
            initial={initial}
            zone={zone}
            required={field.required}
            disabled={disabled}
          />
        );
      }
      if (markdown) {
        return <MarkdownField key={field.key} field={field} initialValue={initialValue} disabled={disabled} />;
      }
      const options = field.dataType === "BOOLEAN" ? ["true", "false"] : enumOptions(field);
      const selection = field.dataType === "BOOLEAN" || field.dataType === "ENUM";

      return (
        <div key={field.key} className="min-w-0 space-y-2">
          <Label htmlFor={name}>{field.label}</Label>
          {selection ? (
            <Select
              items={[
                { value: "", label: t("chooseValue") },
                ...options.map((option) => ({ value: option, label: optionLabel(field, option, t) })),
              ]}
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
                  <SelectItem key={option} value={option}>
                    {optionLabel(field, option, t)}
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
