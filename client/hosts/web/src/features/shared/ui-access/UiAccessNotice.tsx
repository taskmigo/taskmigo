"use client";

import { Alert, AlertTitle } from "@taskmigo/ui/Alert";
import { Button } from "@taskmigo/ui/Button";
import { useTranslations } from "next-intl";
import { useUIAccessState } from "#/internal/shared/ui-access/ui-access-context.ts";

/** Says why protected parts may be missing and what helps. */
export function UIAccessNotice() {
  const t = useTranslations("uiAccess");
  const connection = useTranslations("connection");
  const { failed, outdated, retry } = useUIAccessState();

  return (
    <>
      {failed && (
        <Alert variant="destructive">
          <AlertTitle>{t("failed")}</AlertTitle>
          <Button variant="outline" onClick={retry}>
            {connection("retry")}
          </Button>
        </Alert>
      )}
      {outdated && (
        <Alert>
          <AlertTitle>{t("outdated")}</AlertTitle>
          {/* The person decides when, so that nothing they are writing is lost. */}
          <Button variant="outline" onClick={() => globalThis.location.reload()}>
            {t("reload")}
          </Button>
        </Alert>
      )}
    </>
  );
}
