"use client";

import { Alert, AlertTitle } from "@taskmigo/ui/Alert";
import { Skeleton } from "@taskmigo/ui/Skeleton";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { useUIAccess } from "#/internal/shared/ui-access/UiAccessProvider.tsx";
import type { UIResourceId } from "#/internal/shared/ui-access/ui-resources.generated.ts";

/** Opens a page only for a User who may see it, also when they arrive by its address. */
export function UIPageGuard({ id, children }: { id: UIResourceId; children: ReactNode }) {
  const t = useTranslations("uiAccess");
  const decision = useUIAccess(id);

  if (decision === "allowed") {
    return children;
  }
  if (decision === "loading") {
    return (
      <div aria-hidden="true" className="space-y-4">
        <Skeleton className="h-9 w-48" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  // A failure is told once, above the page.
  if (decision === "denied") {
    return (
      <Alert>
        <AlertTitle>{t("denied")}</AlertTitle>
      </Alert>
    );
  }
}
