"use client";

import { useTranslations } from "next-intl";
import { Alert, AlertTitle } from "@taskmigo/ui/Alert";
import { Button } from "@taskmigo/ui/Button";
import { Skeleton } from "@taskmigo/ui/Skeleton";
import { useConnection } from "#/internal/runtime/connection/SdkConnectionProvider.tsx";

export function ConnectionFeedback() {
  const snapshot = useConnection();
  const t = useTranslations("connection");

  if (snapshot.status === "failed") {
    return (
      <Alert variant="destructive">
        <AlertTitle>{t("failed")}</AlertTitle>
        <Button variant="outline" onClick={() => globalThis.location.reload()}>
          {t("retry")}
        </Button>
      </Alert>
    );
  }

  return (
    <div role="status" aria-label={t("connecting")} className="space-y-4">
      <Skeleton aria-hidden="true" className="h-9 w-48" />
      <Skeleton aria-hidden="true" className="h-48 w-full" />
    </div>
  );
}
