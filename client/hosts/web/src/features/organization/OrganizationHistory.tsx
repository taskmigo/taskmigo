"use client";

import type { HistoryChange, Organization } from "@taskmigo/protocol";
import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Button } from "@taskmigo/ui/Button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@taskmigo/ui/Dialog";
import type { DialogControl } from "@taskmigo/ui/Dialogs";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Instant } from "#/features/account/time-zone/Instant.tsx";
import { NumberedPagination } from "#/features/ticketing/NumberedPagination.tsx";
import { knownMessage } from "#/internal/shared/known-message.ts";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
import { useOrganizationHistory } from "./organization-queries.ts";
import { useOrganizationTree } from "./use-organization-tree.ts";

/** Who changed the name, the parent or the status of one Organization, newest first. */
export function OrganizationHistory({ organization, dialog }: { organization: Organization; dialog: DialogControl }) {
  const t = useTranslations("organizations.history");
  const texts = useTranslations("organizations");
  const errorText = useErrorText();
  const [page, setPage] = useState(1);
  const history = useOrganizationHistory(organization.id, page);
  const events = history.data?.data;
  const total = history.data?.meta.pagination?.offset.totalPages ?? 1;

  return (
    <Dialog {...dialog.root}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="pr-6 wrap-anywhere">{t("title", { name: organization.name })}</DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>
        </DialogHeader>
        {history.isPending && <p role="status">{t("loading")}</p>}
        {history.isError && (
          <Alert variant="destructive">
            <AlertTitle>{errorText(history.error, t("failed"))}</AlertTitle>
            <AlertDescription>
              <Button variant="outline" onClick={() => void history.refetch()}>
                {texts("retry")}
              </Button>
            </AlertDescription>
          </Alert>
        )}
        {events?.length === 0 && <p role="status">{t("empty")}</p>}
        {events && events.length > 0 && (
          <ol className="divide-y rounded-lg border">
            {events.map((event) => (
              <li key={event.id} className="min-w-0 space-y-2 p-3 text-sm">
                <p className="flex flex-wrap justify-between gap-x-4 gap-y-1">
                  <span className="min-w-0 font-medium wrap-anywhere">{event.actor.username}</span>
                  <span className="text-muted-foreground">
                    <Instant at={event.occurredAt} />
                  </span>
                </p>
                <dl className="space-y-1">
                  {event.changes.map((change) => (
                    <Change key={change.field} change={change} created={event.operation === "CREATE"} />
                  ))}
                </dl>
              </li>
            ))}
          </ol>
        )}
        {total > 1 && <NumberedPagination label={t("pagination")} current={page} total={total} onChange={setPage} />}
        <DialogFooter>
          <Button variant="outline" onClick={() => dialog.close()}>
            {texts("close")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Change({ change, created }: { change: HistoryChange; created: boolean }) {
  const t = useTranslations("organizations.history");
  const fields = useTranslations("organizations.history.fields");
  const statuses = useTranslations("organizations.status");
  const tree = useOrganizationTree();

  const show = (value: unknown) => {
    if (typeof value !== "string") {
      return t("none");
    }
    if (change.field === "parentId") {
      // The history keeps the identity, so a parent reads as it is called now.
      return tree.find(({ organization }) => organization.id === value)?.organization.name ?? value;
    }

    return change.field === "status" ? knownMessage(statuses, value) : value;
  };

  return (
    <div className="flex min-w-0 flex-wrap gap-x-2">
      <dt className="text-muted-foreground">{knownMessage(fields, change.field)}</dt>
      <dd className="flex min-w-0 flex-wrap gap-x-2 wrap-anywhere">
        {!created && (
          <>
            <span className="min-w-0">{show(change.before)}</span>
            <span role="img" aria-label={t("changedTo")} className="text-muted-foreground">
              →
            </span>
          </>
        )}
        <span className="min-w-0">{show(change.after)}</span>
      </dd>
    </div>
  );
}
