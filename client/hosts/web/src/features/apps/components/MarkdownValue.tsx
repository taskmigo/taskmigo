"use client";

import { MarkdownContent } from "@taskmigo/ui/Markdown";
import { useLocale } from "next-intl";
import { displayText } from "../display-text.ts";
import { valueDefinitions } from "../dynamic-values.ts";
import type { AppRecord } from "../operations.ts";
import { readPath } from "../references.ts";

/** One long text of a record that is written as Markdown, below the label that its definition gives it. */
export function MarkdownValue({
  definitions,
  values,
  name,
  record,
}: {
  definitions: string;
  values: string;
  name: string;
  record: AppRecord;
}) {
  const locale = useLocale();
  const definition = valueDefinitions.parse(readPath(record, definitions) ?? []).find(({ key }) => key === name);
  const value = readPath(record, `${values}.${name}`);

  return (
    definition && (
      <div className="space-y-3">
        <h2 className="font-semibold">{displayText(definition.labels, locale)}</h2>
        <div className="break-words">{typeof value === "string" ? <MarkdownContent value={value} /> : "—"}</div>
      </div>
    )
  );
}
