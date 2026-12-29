"use client";

import { FormInput } from "@taskmigo/ui/Form";
import { Label } from "@taskmigo/ui/Label";
import { SearchSelect } from "@taskmigo/ui/SearchSelect";
import type { UIResourceItem } from "@taskmigo/protocol";
import { useTranslations } from "next-intl";
import { useId } from "react";

/** The target of a UI Statement: a typed pattern, or a part picked by its label or name. */
export function UIResourcePicker({
  value,
  parts,
  onChange,
}: {
  value: string;
  parts: readonly UIResourceItem[];
  onChange: (resource: string) => void;
}) {
  const t = useTranslations("statementPlayground");
  const id = useId();
  const options = parts.map((part) => ({ value: part.id, label: `${part.label} · ${part.id}` }));

  return (
    <div className="flex min-w-56 flex-1 flex-wrap items-center gap-2">
      <FormInput
        aria-label={t("resource")}
        className="min-w-56 flex-1 font-mono text-sm"
        maxLength={255}
        spellCheck={false}
        autoComplete="off"
        placeholder="tickets.*"
        value={value}
        onChange={(event) => onChange(event.target.value.trim())}
      />
      <Label htmlFor={id} className="sr-only">
        {t("part")}
      </Label>
      <div className="min-w-56">
        <SearchSelect
          id={id}
          value={options.some((option) => option.value === value) ? value : undefined}
          options={options}
          matches={({ label }, search) => label.toLowerCase().includes(search.toLowerCase())}
          searchLabel={t("searchParts")}
          onValueChange={onChange}
        >
          {t("pickPart")}
        </SearchSelect>
      </div>
    </div>
  );
}
