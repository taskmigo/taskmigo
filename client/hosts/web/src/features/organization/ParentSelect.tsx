"use client";

import { Label } from "@taskmigo/ui/Label";
import { SearchSelect } from "@taskmigo/ui/SearchSelect";
import { useTranslations } from "next-intl";
import { useId } from "react";
import { matchesOrganization, type OrganizationNode } from "./organization-model.ts";

const none = "none";

/** Chooses where an Organization is placed. An empty value makes it a root. */
export function ParentSelect({
  value,
  tree,
  parents,
  disabled,
  onChange,
}: {
  value: string;
  /** Every Organization, which names a chosen parent that is no longer possible. */
  tree: readonly OrganizationNode[];
  parents: readonly OrganizationNode[];
  disabled: boolean;
  onChange: (value: string) => void;
}) {
  const t = useTranslations("organizations.form");
  const id = useId();

  const options = [
    { value: none, label: t("noParent"), node: undefined },
    ...parents.map((node) => ({ value: node.organization.id, label: node.path, node })),
  ];

  return (
    <div className="min-w-0 space-y-2">
      <Label htmlFor={id}>{t("parent")}</Label>
      <SearchSelect
        id={id}
        value={value || none}
        options={options}
        matches={({ label, node }, search) =>
          node ? matchesOrganization(node.organization, search) : label.toLowerCase().includes(search.toLowerCase())
        }
        searchLabel={t("searchParent")}
        disabled={disabled}
        onValueChange={(next) => onChange(next === none ? "" : next)}
      >
        {/* A chosen parent that became impossible meanwhile stays visible, because it is still what would be sent. */}
        {value ? tree.find(({ organization }) => organization.id === value)?.path : t("noParent")}
      </SearchSelect>
    </div>
  );
}
