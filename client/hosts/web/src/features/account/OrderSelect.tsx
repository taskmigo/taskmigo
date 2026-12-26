"use client";

import type { SortOrder } from "@taskmigo/protocol";
import { Label } from "@taskmigo/ui/Label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@taskmigo/ui/Select";
import { useTranslations } from "next-intl";
import { useId } from "react";

/** Chooses between the newest and the oldest first. */
export function OrderSelect({
  label,
  value,
  onChange,
  disabled,
  className = "flex flex-wrap items-center gap-2",
  triggerClassName,
}: {
  label: string;
  value: SortOrder;
  onChange: (order: SortOrder) => void;
  disabled?: boolean;
  className?: string;
  triggerClassName?: string;
}) {
  const t = useTranslations("account.order");
  const id = useId();

  const items = [
    { value: "asc", label: t("asc") },
    { value: "desc", label: t("desc") },
  ];

  return (
    <div className={className}>
      <Label htmlFor={id}>{label}</Label>
      <Select
        items={items}
        value={value}
        disabled={disabled}
        onValueChange={(next) => {
          if (next) {
            onChange(next as SortOrder);
          }
        }}
      >
        <SelectTrigger id={id} className={triggerClassName}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
