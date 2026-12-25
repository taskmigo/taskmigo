"use client";

import { useTranslations } from "next-intl";
import { Button } from "@taskmigo/ui/Button";
import { Pagination, PaginationContent, PaginationItem } from "@taskmigo/ui/Pagination";
import { pageItems } from "./tickets/ticket-history-model";

/** Numbered page controls of a panel, aligned to the bottom right. */
export function NumberedPagination({
  label,
  current,
  total,
  onChange,
}: {
  label: string;
  current: number;
  total: number;
  onChange: (page: number) => void;
}) {
  const t = useTranslations("tickets.pagination");

  return (
    <Pagination aria-label={label} className="justify-end">
      <PaginationContent className="flex-wrap justify-end">
        <PaginationItem>
          <Button variant="ghost" disabled={current <= 1} onClick={() => onChange(current - 1)}>
            {t("previous")}
          </Button>
        </PaginationItem>
        {pageItems(current, total).map((item, index, items) => (
          <PaginationItem key={item === "gap" ? `gap-after-${items[index - 1]}` : item}>
            {item === "gap" ? (
              <span aria-hidden className="px-2 text-muted-foreground">
                …
              </span>
            ) : (
              <Button
                variant={item === current ? "outline" : "ghost"}
                aria-current={item === current ? "page" : undefined}
                aria-label={t("page", { page: item })}
                onClick={() => onChange(item)}
              >
                {item}
              </Button>
            )}
          </PaginationItem>
        ))}
        <PaginationItem>
          <Button variant="ghost" disabled={current >= total} onClick={() => onChange(current + 1)}>
            {t("next")}
          </Button>
        </PaginationItem>
      </PaginationContent>
    </Pagination>
  );
}
