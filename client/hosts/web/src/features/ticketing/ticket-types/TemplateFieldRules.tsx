"use client";

import type { EnumOption } from "@taskmigo/protocol";
import { Button } from "@taskmigo/ui/Button";
import { FormInput, LockedInput } from "@taskmigo/ui/Form";
import { Label } from "@taskmigo/ui/Label";
import { Switch } from "@taskmigo/ui/Switch";
import { Plus, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId } from "react";
import { DateTimeInput } from "#/features/account/time-zone/DateTimeInput.tsx";
import { LabelEditor } from "../labels/LabelEditor";
import {
  fieldError,
  newOption,
  optionError,
  publishedOption,
  type DraftOption,
  type TemplateDraftField,
} from "./ticket-template-management-model";

/** The label, translations and type-specific rules of one Template field. */
export function TemplateFieldRules({
  field,
  published,
  disabled,
  onChange,
}: {
  field: TemplateDraftField;
  /** The options that versions of this field have already published. */
  published: readonly EnumOption[];
  disabled: boolean;
  onChange: (field: TemplateDraftField) => void;
}) {
  const t = useTranslations("ticketTypes.editor");
  const enumeration = field.dataType === "ENUM";

  return (
    <div className="space-y-4">
      <LabelEditor
        fieldKey={field.key}
        targets={[
          { id: field.fieldId, labels: field.labels },
          ...field.options.map(({ id, key, labels }) => ({ id: "option:" + id, optionKey: key, labels })),
        ]}
        disabled={disabled}
        onChange={(targets) => {
          const labels = new Map(targets.map((target) => [target.id, target.labels]));

          onChange({
            ...field,
            labels: labels.get(field.fieldId) ?? field.labels,
            options: field.options.map((option) => ({
              ...option,
              labels: labels.get("option:" + option.id) ?? option.labels,
            })),
          });
        }}
      />
      <div className="border-y py-1">
        <RuleSwitch
          label={t("required")}
          checked={field.required}
          disabled={disabled}
          onChange={(required) => onChange({ ...field, required })}
        />
        {enumeration && (
          <RuleSwitch
            label={t("multiple")}
            checked={field.multiple}
            disabled={disabled}
            onChange={(multiple) => onChange({ ...field, multiple })}
          />
        )}
      </div>
      <FieldBounds field={field} disabled={disabled} onChange={onChange} />
      {enumeration && <AllowedOptions field={field} published={published} disabled={disabled} onChange={onChange} />}
    </div>
  );
}

function RuleSwitch({
  label,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  checked: boolean;
  disabled: boolean;
  onChange: (checked: boolean) => void;
}) {
  const id = useId();

  return (
    <div className="flex min-h-11 items-center justify-between gap-3">
      <Label id={id}>{label}</Label>
      <Switch aria-labelledby={id} checked={checked} disabled={disabled} onCheckedChange={onChange} />
    </div>
  );
}

function FieldBounds({
  field,
  disabled,
  onChange,
}: {
  field: TemplateDraftField;
  disabled: boolean;
  onChange: (field: TemplateDraftField) => void;
}) {
  const t = useTranslations("ticketTypes.editor");
  const id = useId();
  if (!["STRING", "NUMBER", "DATE", "DATETIME"].includes(field.dataType)) {
    return;
  }

  const reason = fieldError(field);
  const dateTime = field.dataType === "DATETIME";
  // A date and time says itself what is wrong with it.
  const invalid = reason === "order" || (reason === "bounds" && !dateTime);

  return (
    <div className="space-y-2">
      <div className="grid gap-3 sm:grid-cols-2">
        {(["minimum", "maximum"] as const).map((bound) =>
          dateTime ? (
            <DateTimeInput
              key={bound}
              label={t(bound)}
              value={field[bound]}
              disabled={disabled}
              errorId={invalid ? id + "error" : undefined}
              onChange={(value) => onChange({ ...field, [bound]: value })}
            />
          ) : (
            <div key={bound} className="min-w-0 space-y-2">
              <Label htmlFor={id + bound}>{t(field.dataType === "STRING" ? `${bound}Length` : bound)}</Label>
              <FormInput
                id={id + bound}
                type={field.dataType === "DATE" ? "date" : "text"}
                inputMode={field.dataType === "STRING" ? "numeric" : undefined}
                aria-invalid={invalid || undefined}
                aria-describedby={invalid ? id + "error" : undefined}
                value={field[bound]}
                disabled={disabled}
                onChange={(event) => onChange({ ...field, [bound]: event.target.value })}
              />
            </div>
          ),
        )}
      </div>
      {invalid && (
        <p id={id + "error"} role="alert" className="text-sm text-destructive">
          {t(`errors.${reason}`)}
        </p>
      )}
    </div>
  );
}

function AllowedOptions({
  field,
  published,
  disabled,
  onChange,
}: {
  field: TemplateDraftField;
  published: readonly EnumOption[];
  disabled: boolean;
  onChange: (field: TemplateDraftField) => void;
}) {
  const t = useTranslations("ticketTypes.editor");

  const update = (id: string, change: (option: DraftOption) => DraftOption) =>
    onChange({ ...field, options: field.options.map((option) => (option.id === id ? change(option) : option)) });

  return (
    <fieldset className="min-w-0 space-y-3">
      <legend className="text-sm font-semibold">{t("allowedOptions")}</legend>
      {field.options.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("noOptions")}</p>
      ) : (
        <>
          <div aria-hidden="true" className={`${optionGrid} text-xs font-medium text-muted-foreground`}>
            <span>{t("optionKey")}</span>
            <span>{t("optionLabel")}</span>
          </div>
          <ul className="space-y-2">
            {field.options.map((option, index) => (
              <OptionRow
                key={option.id}
                option={option}
                number={index + 1}
                reason={optionError(option, field.options, published)}
                disabled={disabled}
                onChange={(change) => update(option.id, change)}
                onReuse={() => {
                  const reused = published.find(({ key }) => key === option.key);
                  if (reused) {
                    update(option.id, ({ id }) => ({ ...publishedOption(reused), id }));
                  }
                }}
                onRemove={() =>
                  onChange({ ...field, options: field.options.filter((previous) => previous.id !== option.id) })
                }
              />
            ))}
          </ul>
          <p className="text-xs text-muted-foreground">{t("keysImmutable")}</p>
        </>
      )}
      <Button
        variant="outline"
        className="w-full"
        disabled={disabled}
        onClick={() =>
          onChange({
            ...field,
            options: [...field.options, newOption()],
          })
        }
      >
        <Plus aria-hidden="true" />
        {t("addOption")}
      </Button>
    </fieldset>
  );
}

const optionGrid =
  "grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)_2.25rem] gap-2 pointer-coarse:grid-cols-[minmax(0,2fr)_minmax(0,3fr)_2.75rem]";

function OptionRow({
  option,
  number,
  reason,
  disabled,
  onChange,
  onReuse,
  onRemove,
}: {
  option: DraftOption;
  number: number;
  reason: ReturnType<typeof optionError>;
  disabled: boolean;
  onChange: (change: (option: DraftOption) => DraftOption) => void;
  onReuse: () => void;
  onRemove: () => void;
}) {
  const t = useTranslations("ticketTypes.editor");
  const errorId = useId();
  const describedBy = reason && errorId;

  return (
    <li className="space-y-1.5">
      <div className={optionGrid}>
        {option.published ? (
          <LockedInput aria-label={t("optionKeyNumber", { number })} className="font-mono" value={option.key} />
        ) : (
          <FormInput
            aria-label={t("optionKeyNumber", { number })}
            className="font-mono"
            value={option.key}
            disabled={disabled}
            autoCapitalize="none"
            spellCheck={false}
            aria-invalid={(reason && reason !== "optionLabel") || undefined}
            aria-describedby={describedBy}
            onChange={(event) => onChange((current) => ({ ...current, key: event.target.value }))}
          />
        )}
        <FormInput
          aria-label={t("optionLabelNumber", { number })}
          lang="en"
          value={option.labels.en}
          disabled={disabled}
          aria-invalid={reason === "optionLabel" || undefined}
          aria-describedby={describedBy}
          onChange={(event) =>
            onChange((current) => ({ ...current, labels: { ...current.labels, en: event.target.value } }))
          }
        />
        <Button
          variant="ghost"
          iconOnly
          aria-label={t("removeOption", { name: option.key || String(number) })}
          disabled={disabled}
          onClick={onRemove}
        >
          <X aria-hidden="true" />
        </Button>
      </div>
      {reason && (
        <div className="flex flex-wrap items-center gap-2">
          <p id={errorId} role="alert" className="min-w-0 flex-1 text-xs text-destructive">
            {t(`errors.${reason}`)}
          </p>
          {reason === "optionReserved" && (
            <Button variant="outline" size="sm" disabled={disabled} onClick={onReuse}>
              {t("reuseOption")}
            </Button>
          )}
        </div>
      )}
    </li>
  );
}
