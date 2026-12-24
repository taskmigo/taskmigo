import type { ReactNode } from "react";
import { z } from "zod";
import { Section } from "#/features/shared/Section.tsx";
import type { AppRecord } from "./RecordPage.tsx";

export const detailField = z.strictObject({
  field: z.string(),
  label: z.string(),
  /** Shows each item of a list on its own line. */
  format: z.literal("list").optional(),
  /** Takes the width of two fields. */
  wide: z.boolean().default(false),
  /** Shows the field only while another one has one of these values. */
  visible: z.strictObject({ field: z.string(), in: z.array(z.string()).min(1) }).optional(),
});

type DetailField = z.output<typeof detailField>;

function display(value: unknown, format: DetailField["format"]): ReactNode {
  if (format === "list") {
    const items = Array.isArray(value) ? value.map(String) : [];

    return items.length > 0 ? (
      <ul className="space-y-1">
        {[...new Set(items)].map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    ) : (
      "—"
    );
  }

  return value === undefined || value === null || value === "" ? "—" : String(value);
}

/** Shows chosen fields of one record. */
export function DetailList({
  title,
  fields,
  record,
}: {
  title: string;
  fields: readonly DetailField[];
  record: AppRecord;
}) {
  return (
    <Section title={title}>
      <dl className="grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">
        {fields
          .filter(({ visible }) => !visible || visible.in.includes(String(record[visible.field])))
          .map(({ field, label, format, wide }) => (
            <div key={field} className={wide ? "min-w-0 sm:col-span-2" : "min-w-0"}>
              <dt className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{label}</dt>
              <dd className="mt-1.5 text-base font-medium break-words text-foreground">
                {display(record[field], format)}
              </dd>
            </div>
          ))}
      </dl>
    </Section>
  );
}
