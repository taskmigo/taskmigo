"use client";

import { ClipboardList } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Button } from "@taskmigo/ui/Button";
import { useTranslations } from "next-intl";

const frame = "flex min-h-72 flex-col items-center justify-center gap-3 rounded-lg border p-8 text-center";

/** A later page that no longer has rows. */
export function EmptyPage({ onPrevious, onFirst }: { onPrevious: () => void; onFirst: () => void }) {
  const t = useTranslations("tickets.empty");

  return (
    <div className={frame}>
      <ClipboardList className="size-9 text-muted-foreground" />
      <h2 className="font-semibold">{t("pageTitle")}</h2>
      <p className="max-w-sm text-sm text-muted-foreground">{t("pageDescription")}</p>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={onPrevious}>
          {t("previous")}
        </Button>
        <Button variant="outline" onClick={onFirst}>
          {t("firstPage")}
        </Button>
      </div>
    </div>
  );
}

export function NoTickets({ failed, disabled, onClear }: { failed: boolean; disabled: boolean; onClear: () => void }) {
  const t = useTranslations("tickets.empty");

  return (
    <div className={frame}>
      <ClipboardList className="size-9 text-muted-foreground" />
      <h2 className="font-semibold">{t("noTicketsTitle")}</h2>
      <p className="max-w-sm text-sm text-muted-foreground">{t("noTicketsDescription")}</p>
      {failed && (
        <Alert variant="destructive">
          <AlertTitle>{t("clearFailedTitle")}</AlertTitle>
          <AlertDescription>{t("clearFailedDescription")}</AlertDescription>
        </Alert>
      )}
      <Button variant="outline" disabled={disabled} onClick={onClear}>
        {t("clearFilters")}
      </Button>
    </div>
  );
}
