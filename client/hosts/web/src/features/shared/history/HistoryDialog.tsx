"use client";

import type { HistoryChange, HistoryEvent } from "@taskmigo/protocol";
import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Button } from "@taskmigo/ui/Button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@taskmigo/ui/Dialog";
import type { DialogControl } from "@taskmigo/ui/Dialogs";
import type { ReactNode } from "react";
import { Instant } from "#/features/account/time-zone/Instant.tsx";
import { NumberedPagination } from "#/features/ticketing/NumberedPagination.tsx";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";

export interface HistoryLabels {
  title: string;
  description: string;
  loading: string;
  failed: string;
  empty: string;
  pagination: string;
  none: string;
  changedTo: string;
  retry: string;
  close: string;
}

interface History {
  readonly data?:
    | { data: readonly HistoryEvent[]; meta: { pagination?: { offset: { totalPages: number } } | undefined } }
    | undefined;
  readonly isPending: boolean;
  readonly isError: boolean;
  readonly error: Error | null;
  readonly refetch: () => unknown;
}

/** Who changed what of one thing, newest first. */
export function HistoryDialog({
  labels,
  history,
  page,
  onPage,
  fieldName,
  showValue,
  dialog,
}: {
  labels: HistoryLabels;
  history: History;
  page: number;
  onPage: (page: number) => void;
  fieldName: (field: string) => string;
  /** How a recorded value reads. */
  showValue: (field: string, value: string) => ReactNode;
  dialog: DialogControl;
}) {
  const errorText = useErrorText();
  const events = history.data?.data;
  const total = history.data?.meta.pagination?.offset.totalPages ?? 1;
  const show = (field: string, value: unknown) => (typeof value === "string" ? showValue(field, value) : labels.none);

  const change = ({ field, before, after }: HistoryChange, created: boolean) => (
    <div key={field} className="flex min-w-0 flex-wrap gap-x-2">
      <dt className="text-muted-foreground">{fieldName(field)}</dt>
      <dd className="flex min-w-0 flex-wrap gap-x-2 wrap-anywhere">
        {!created && (
          <>
            <span className="min-w-0">{show(field, before)}</span>
            <span role="img" aria-label={labels.changedTo} className="text-muted-foreground">
              →
            </span>
          </>
        )}
        <span className="min-w-0">{show(field, after)}</span>
      </dd>
    </div>
  );

  return (
    <Dialog {...dialog.root}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="pr-6 wrap-anywhere">{labels.title}</DialogTitle>
          <DialogDescription>{labels.description}</DialogDescription>
        </DialogHeader>
        {history.isPending && <p role="status">{labels.loading}</p>}
        {history.isError && (
          <Alert variant="destructive">
            <AlertTitle>{errorText(history.error, labels.failed)}</AlertTitle>
            <AlertDescription>
              <Button variant="outline" onClick={() => void history.refetch()}>
                {labels.retry}
              </Button>
            </AlertDescription>
          </Alert>
        )}
        {events?.length === 0 && <p role="status">{labels.empty}</p>}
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
                <dl className="space-y-1">{event.changes.map((each) => change(each, event.operation === "CREATE"))}</dl>
              </li>
            ))}
          </ol>
        )}
        {total > 1 && <NumberedPagination label={labels.pagination} current={page} total={total} onChange={onPage} />}
        <DialogFooter>
          <Button variant="outline" onClick={() => dialog.close()}>
            {labels.close}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
