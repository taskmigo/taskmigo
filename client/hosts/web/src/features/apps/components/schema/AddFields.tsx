"use client";

import { Button } from "@taskmigo/ui/Button";
import { Checkbox } from "@taskmigo/ui/Checkbox";
import { SearchInput } from "@taskmigo/ui/Form";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { useLabel } from "../localized/use-label.ts";
import { ResponsiveDialog } from "../ResponsiveDialog.tsx";
import type { RegisteredField } from "./schema-draft.ts";

/** Pick any number of active registered fields; searching never drops what is already selected. */
export function AddFields({
  open,
  onOpenChange,
  available,
  onAdd,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  available: readonly RegisteredField[];
  onAdd: (fields: RegisteredField[]) => void;
}) {
  const t = useTranslations("components.schema.addFields");
  const types = useTranslations("components.schema.dataTypes");
  const locale = useLocale();
  const label = useLabel();
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const term = search.trim().toLocaleLowerCase(locale);

  const matching = available.filter((field) =>
    [label(field.labels), field.key].some((text) => text.toLocaleLowerCase(locale).includes(term)),
  );

  const chosen = available.filter((field) => selected.has(field.id));

  function change(next: boolean) {
    onOpenChange(next);
    if (!next) {
      setSearch("");
      setSelected(new Set());
    }
  }

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={change}
      title={t("title")}
      description={t("description")}
      footer={
        <>
          <Button variant="outline" onClick={() => change(false)}>
            {t("cancel")}
          </Button>
          <Button
            disabled={chosen.length === 0}
            onClick={() => {
              onAdd(chosen);
              change(false);
            }}
          >
            {chosen.length === 0 ? t("addNone") : t("add", { count: chosen.length })}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <SearchInput
          aria-label={t("search")}
          placeholder={t("search")}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        {available.length === 0 && <p className="text-sm text-muted-foreground">{t("none")}</p>}
        {available.length > 0 && matching.length === 0 && (
          <p role="status" className="text-sm text-muted-foreground">
            {t("noMatches")}
          </p>
        )}
        {matching.length > 0 && (
          <ul className="divide-y rounded-lg border">
            {matching.map((field) => (
              <li key={field.id}>
                <label className="flex min-h-14 cursor-pointer items-center gap-3 px-3 py-2.5 hover:bg-muted has-data-checked:bg-accent">
                  <Checkbox
                    checked={selected.has(field.id)}
                    onCheckedChange={(checked) =>
                      setSelected((current) => {
                        const next = new Set(current);
                        if (checked) {
                          next.add(field.id);
                        } else {
                          next.delete(field.id);
                        }

                        return next;
                      })
                    }
                  />
                  <span className="min-w-0 flex-1 space-y-0.5">
                    <span className="block text-sm font-medium break-words">{label(field.labels)}</span>
                    <span className="block text-xs break-words text-muted-foreground">
                      {field.key} · {types(field.dataType)}
                    </span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        )}
      </div>
    </ResponsiveDialog>
  );
}
