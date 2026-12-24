"use client";

import { Badge } from "@taskmigo/ui/Badge";
import { Card, CardContent } from "@taskmigo/ui/Card";
import { useLocale } from "next-intl";
import type { ReactNode } from "react";
import { z } from "zod";
import { Section } from "#/features/shared/Section.tsx";
import { condition, isMet } from "../conditions.ts";
import { displayText } from "../display-text.ts";
import { optionText, selectedKeys, valueDefinitions, type ValueDefinition } from "../dynamic-values.ts";
import type { AppRecord } from "../operations.ts";
import { isEmpty, readPath } from "../references.ts";
import { reference } from "./table-schema.ts";
import { ReferencedValue } from "./TableCells.tsx";
import { useReferences } from "./use-references.ts";
import { Value, valueFormat } from "./Value.tsx";
import { propertyGrid } from "./Workspace.tsx";

export const detailField = z.strictObject({
  ...valueFormat,
  label: z.string(),
  reference: reference.optional(),
  /** Takes the width of two fields. */
  wide: z.boolean().default(false),
  visible: condition.optional(),
});

/** The values that a record has besides its fixed fields. */
export const detailDynamic = z.strictObject({
  definitions: z.string(),
  values: z.string(),
  /** Leaves out these keys, because the page shows them elsewhere. */
  except: z.array(z.string()).default([]),
});

export const detailLayout = z.enum(["wide", "narrow", "plain"]);

export type DetailField = z.output<typeof detailField>;

interface DetailContent {
  /** Without a title, the fields stand in a plain card. */
  title?: string | undefined;
  /** `narrow` has two fields in a row. `plain` has no frame, and fits beside the main area of a workspace. */
  layout: z.output<typeof detailLayout>;
  fields: readonly DetailField[];
  dynamic?: z.output<typeof detailDynamic> | undefined;
  /** Whether a plain list stands in a narrow panel. */
  beside: boolean;
  record: AppRecord;
}

/** One typed value, shown with the labels that its own definition gives it. */
function DynamicValue({ definition, value }: { definition: ValueDefinition; value: unknown }) {
  const locale = useLocale();
  if (isEmpty(value)) {
    return "—";
  }
  if (definition.dataType !== "ENUM") {
    return String(value);
  }
  const texts = selectedKeys(value).map((key) => ({ key, text: optionText(definition, key, locale) }));

  return Array.isArray(value) ? (
    <ul className="flex flex-wrap gap-1.5">
      {texts.map(({ key, text }) => (
        <li key={key} className="max-w-full">
          <Badge variant="secondary" className="h-auto min-h-5 max-w-full break-words whitespace-normal">
            {text}
          </Badge>
        </li>
      ))}
    </ul>
  ) : (
    texts.map(({ text }) => text)
  );
}

/** Shows chosen fields of one record. */
export function DetailList({ title, layout, fields, dynamic, beside, record }: DetailContent) {
  const locale = useLocale();
  const references = useReferences(fields);
  const plain = layout === "plain";
  const left = new Set(dynamic?.except);

  const definitions = dynamic
    ? valueDefinitions.parse(readPath(record, dynamic.definitions) ?? []).filter(({ key }) => !left.has(key))
    : [];

  const entries: { key: string; label: string; wide: boolean; content: ReactNode }[] = [
    ...fields
      .filter(({ visible }) => isMet(visible, record))
      .map((field) => ({
        key: field.field,
        label: field.label,
        wide: field.wide,
        content: field.reference ? (
          <ReferencedValue
            spec={field}
            reference={field.reference}
            record={record}
            references={references}
            surface="card"
          />
        ) : (
          <Value record={record} spec={field} surface="card" />
        ),
      })),
    ...definitions.map((definition) => ({
      key: `dynamic:${definition.key}`,
      label: displayText(definition.labels, locale) ?? definition.key,
      wide: false,
      content: (
        <DynamicValue definition={definition} value={readPath(record, `${dynamic?.values ?? ""}.${definition.key}`)} />
      ),
    })),
  ];

  const list = (
    <dl
      className={
        plain
          ? propertyGrid(beside)
          : "grid gap-x-8 gap-y-6 sm:grid-cols-2" + (layout === "wide" ? " lg:grid-cols-4" : "")
      }
    >
      {entries.map(({ key, label, wide, content }) => (
        <div key={key} className={wide ? "min-w-0 sm:col-span-2" : "min-w-0"}>
          <dt
            className={
              plain
                ? "text-sm break-words text-muted-foreground"
                : "text-xs font-medium tracking-wide text-muted-foreground uppercase"
            }
          >
            {label}
          </dt>
          <dd className={plain ? "mt-1 break-words" : "mt-1.5 text-base font-medium break-words text-foreground"}>
            {content}
          </dd>
        </div>
      ))}
    </dl>
  );

  if (plain) {
    return list;
  }

  return title === undefined ? (
    <Card size="sm">
      <CardContent>{list}</CardContent>
    </Card>
  ) : (
    <Section title={title}>{list}</Section>
  );
}
