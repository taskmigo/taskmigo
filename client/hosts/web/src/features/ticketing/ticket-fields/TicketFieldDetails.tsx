"use client";

import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Button } from "@taskmigo/ui/Button";
import { useTranslations } from "next-intl";
import { TicketFieldProperties } from "./TicketFieldProperties";
import { useTicketField } from "./ticket-field-queries";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";

export function TicketFieldDetails({ id }: { id: string }) {
  const t = useTranslations("ticketFields.details");
  const query = useTicketField(id);
  const errorText = useErrorText();

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">{t("title")}</h1>
      </div>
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
