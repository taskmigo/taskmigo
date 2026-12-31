"use client";

import type { DirectorySource } from "@taskmigo/protocol";
import { Badge } from "@taskmigo/ui/Badge";
import { useTranslations } from "next-intl";

export function DirectorySourceBadge({ source, detail }: { source: DirectorySource; detail?: string | undefined }) {
  const t = useTranslations("directory");

  return (
    <Badge
      variant="secondary"
      className="h-auto max-w-full justify-start rounded-md text-left wrap-anywhere whitespace-normal"
    >
      {[source.name, detail, source.archived ? t("archived") : undefined].filter(Boolean).join(" · ")}
    </Badge>
  );
}
