"use client";

import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Button } from "@taskmigo/ui/Button";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
import { useLabel } from "../labels/use-label";
import { TicketFieldProperties } from "./TicketFieldProperties";
import { useTicketField } from "./ticket-field-queries";

export function TicketFieldDetails({
  id,
  renderTitle,
}: {
  id: string;
  renderTitle?: (state: { title?: string; loading: boolean }) => ReactNode;
}) {
  const t = useTranslations("ticketFields.details");
  const query = useTicketField(id);
  const errorText = useErrorText();
  const label = useLabel();

  return (
    <section aria-label={t("title")} className="min-w-0 space-y-6">
      {renderTitle?.({ ...(query.data && { title: label(query.data.labels) }), loading: query.isPending })}
      {query.isPending && <p role="status">{t("loading")}</p>}
      {query.isError && (
        <Alert variant="destructive">
          <AlertTitle>{t("loadFailed")}</AlertTitle>
          <AlertDescription>
            {errorText(query.error)}
            <Button variant="outline" onClick={() => void query.refetch()}>
              {t("retry")}
            </Button>
          </AlertDescription>
        </Alert>
      )}
      {query.isSuccess && <TicketFieldProperties key={query.data.id} saved={query.data} />}
    </section>
  );
}
