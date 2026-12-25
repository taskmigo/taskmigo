"use client";

import { localeNames, isLocale } from "@taskmigo/foundation/locale";
import { Badge } from "@taskmigo/ui/Badge";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Instant } from "#/features/account/time-zone/Instant.tsx";
import { useLabel } from "../labels/use-label";
import {
  fieldDifferences,
  templateChanges,
  validBound,
  type FieldDifference,
  type TemplateDraftField,
} from "./ticket-template-management-model";

const kindVariant = { added: "success", modified: "accent", removed: "destructive" } as const;

function languageName(language: string) {
  return isLocale(language) ? localeNames[language] : language;
}

/** Every reviewed property with its previous and next value, grouped by field. */
export function TemplateChangeSummary({
  base,
  fields,
}: {
  base: readonly TemplateDraftField[];
  fields: readonly TemplateDraftField[];
}) {
  const t = useTranslations("ticketTypes.review");
  const types = useTranslations("ticketFields.dataTypes");
  const label = useLabel();
  const original = new Map(base.map((field) => [field.fieldId, field]));
  const changes = templateChanges(base, fields);

  const entries = [
    ...changes.added.map((field) => ({ field, kind: "added" as const })),
    ...changes.changed.map((field) => ({ field, kind: "modified" as const })),
    ...changes.removed.map((field) => ({ field, kind: "removed" as const })),
  ];

  if (entries.length === 0) {
    return <p className="text-sm text-muted-foreground">{t("noChanges")}</p>;
  }

  return (
    <ul className="min-w-0 space-y-3">
      {entries.map(({ field, kind }) => (
        <li key={field.fieldId} className="min-w-0 rounded-lg border">
          <div className="flex items-start justify-between gap-3 p-3">
            <div className="min-w-0 space-y-0.5">
              <p className="text-sm font-semibold break-words">{label(field.labels) || field.key}</p>
              <p className="text-xs break-words text-muted-foreground">
                {field.key} · {types(field.dataType)}
              </p>
            </div>
            <Badge variant={kindVariant[kind]}>{t(`kind.${kind}`)}</Badge>
          </div>
          {kind === "added" && <AddedField field={field} />}
          {kind === "modified" && (
            <Differences
              differences={fieldDifferences(original.get(field.fieldId) ?? field, field)}
              before={original.get(field.fieldId) ?? field}
              after={field}
            />
          )}
        </li>
      ))}
    </ul>
  );
}

function Rows({ children }: { children: ReactNode }) {
  return <dl className="divide-y border-t text-sm">{children}</dl>;
}

function Row({ name, children }: { name: ReactNode; children: ReactNode }) {
  return (
    <div className="grid gap-1 px-3 py-2.5 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] sm:gap-3">
      <dt className="min-w-0 break-words text-muted-foreground">{name}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  );
}

/** An added field is listed with the values it starts with; there is nothing to compare them to. */
function AddedField({ field }: { field: TemplateDraftField }) {
  const t = useTranslations("ticketTypes.review");
  const text = field.dataType === "STRING";

  return (
    <Rows>
      {Object.entries(field.labels).map(([language, value]) => (
        <Row key={language} name={t("label", { language: languageName(language) })}>
          <span lang={language}>{value}</span>
        </Row>
      ))}
      <Row name={t("property.required")}>{t(field.required ? "required" : "optional")}</Row>
      {field.dataType === "ENUM" && (
        <Row name={t("property.multiple")}>{t(field.multiple ? "multiple" : "single")}</Row>
      )}
      {field.minimum && (
        <Row name={t(text ? "property.minimumLength" : "property.minimum")}>
          <Bound field={field} value={field.minimum} />
        </Row>
      )}
      {field.maximum && (
        <Row name={t(text ? "property.maximumLength" : "property.maximum")}>
          <Bound field={field} value={field.maximum} />
        </Row>
      )}
      {field.options.length > 0 && (
        <Row name={t("allowedOptions")}>
          <ul className="space-y-1">
            {field.options.map((option) => (
              <OptionEntry key={option.key} sign="+" option={option} />
            ))}
          </ul>
        </Row>
      )}
    </Rows>
  );
}

/** A limit of a DATETIME Field is a moment, so it is read in the account's time zone. */
function Bound({ field, value }: { field: TemplateDraftField; value: string | number | undefined }) {
  const t = useTranslations("ticketTypes.review");
  if (value === undefined) {
    return t("none");
  }

  // The comparison with a newer version follows the typing, so a limit can still be incomplete.
  return field.dataType === "DATETIME" && validBound("DATETIME", String(value)) ? (
    <Instant at={String(value)} precise="auto" />
  ) : (
    value
  );
}

function OptionEntry({
  sign,
  option,
}: {
  sign: "+" | "−";
  option: Pick<TemplateDraftField["options"][number], "key" | "labels">;
}) {
  const t = useTranslations("ticketTypes.review");

  return (
    <li className={sign === "+" ? "text-x-success" : "text-destructive"}>
      <span className="sr-only">{t(sign === "+" ? "optionAdded" : "optionRemoved")} </span>
      <span aria-hidden="true">{sign} </span>
      <span className="font-mono">{option.key}</span>
      {Object.entries(option.labels).map(([language, value]) => (
        <span key={language} className="text-muted-foreground">
          {" · "}
          {languageName(language)}: <span lang={language}>{value}</span>
        </span>
      ))}
    </li>
  );
}

function Change({ before, after }: { before: ReactNode; after: ReactNode }) {
  const t = useTranslations("ticketTypes.review");

  return (
    <>
      <span className="text-muted-foreground">{before}</span>
      <span className="text-muted-foreground" aria-hidden="true">
        {" → "}
      </span>
      <span className="sr-only"> {t("changedTo")} </span>
      <span className="font-medium text-x-success">{after}</span>
    </>
  );
}

function optionEnglish(field: TemplateDraftField, key: string) {
  return field.options.find((option) => option.key === key)?.labels.en;
}

function Differences({
  differences,
  before,
  after,
}: {
  differences: readonly FieldDifference[];
  before: TemplateDraftField;
  after: TemplateDraftField;
}) {
  const t = useTranslations("ticketTypes.review");

  const optionChanges = differences.flatMap((difference) =>
    difference.property === "optionAdded" || difference.property === "optionRemoved" ? [difference] : [],
  );

  /** An absent translation is shown as what the viewer actually gets: the English text. */
  const text = (value: string | undefined, english: string | undefined) =>
    value === undefined ? t("fallback", { text: english ?? "" }) : value;

  return (
    <Rows>
      {differences.map((difference) => {
        switch (difference.property) {
          case "label": {
            return (
              <Row
                key={"label:" + difference.language}
                name={t("label", { language: languageName(difference.language) })}
              >
                <Change
                  before={text(difference.before, before.labels.en)}
                  after={text(difference.after, after.labels.en)}
                />
              </Row>
            );
          }
          case "optionLabel": {
            return (
              <Row
                key={["option", difference.key, difference.language].join(":")}
                name={t("optionLabel", { key: difference.key, language: languageName(difference.language) })}
              >
                <Change
                  before={text(difference.before, optionEnglish(before, difference.key))}
                  after={text(difference.after, optionEnglish(after, difference.key))}
                />
              </Row>
            );
          }
          case "required": {
            return (
              <Row key="required" name={t("property.required")}>
                <Change
                  before={t(difference.before ? "required" : "optional")}
                  after={t(difference.after ? "required" : "optional")}
                />
              </Row>
            );
          }
          case "multiple": {
            return (
              <Row key="multiple" name={t("property.multiple")}>
                <Change
                  before={t(difference.before ? "multiple" : "single")}
                  after={t(difference.after ? "multiple" : "single")}
                />
              </Row>
            );
          }
          case "optionAdded":
          case "optionRemoved": {
            return;
          }
          case "minimumLength":
          case "maximumLength":
          case "minimum":
          case "maximum": {
            return (
              <Row key={difference.property} name={t(`property.${difference.property}`)}>
                <Change
                  before={<Bound field={before} value={difference.before} />}
                  after={<Bound field={after} value={difference.after} />}
                />
              </Row>
            );
          }
        }
      })}
      {optionChanges.length > 0 && (
        <Row name={t("allowedOptions")}>
          <ul className="space-y-1">
            {optionChanges.map((change) => (
              <OptionEntry key={change.key} sign={change.property === "optionAdded" ? "+" : "−"} option={change} />
            ))}
          </ul>
        </Row>
      )}
    </Rows>
  );
}
