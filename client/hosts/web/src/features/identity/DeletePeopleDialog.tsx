"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@taskmigo/ui/AlertDialog";
import { Button } from "@taskmigo/ui/Button";
import { useDeletePeople } from "./people-queries.ts";
import { SdkRequestError } from "#/internal/shared/resources/sdk-result.ts";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";

type Person = { id?: string | null | undefined; displayName?: string | null | undefined };

function failureReason(error: unknown): "unavailable" | "incomplete" | "failed" {
  if (!(error instanceof SdkRequestError)) {
    return "incomplete";
  }

  return error.status === 403 || error.status === 404 ? "unavailable" : "failed";
}

export function DeletePeopleDialog({
  open,
  people,
  onOpenChange,
  onSettled,
}: {
  open: boolean;
  people: readonly Person[];
  onOpenChange: (open: boolean) => void;
  /** Called after every attempt with the ids that could not be deleted. */
  onSettled: (failedIds: string[]) => void;
}) {
  const t = useTranslations("people.delete");
  const errorText = useErrorText();
  const mutation = useDeletePeople();
  const running = mutation.isPending;
  const report = mutation.data;
  // Keep the names visible after a refetch removed deleted rows from `people`.
  const [snapshot, setSnapshot] = useState<readonly Person[]>([]);

  const listed = report ? snapshot : people;
  const nameOf = (id: string) => listed.find((person) => person.id === id)?.displayName ?? t("unknownPerson");

  function close(next: boolean) {
    if (running) {
      return;
    }
    if (!next) {
      mutation.reset();
    }
    onOpenChange(next);
  }

  async function confirm() {
    setSnapshot(people);
    const ids = people.flatMap((person) => (person.id ? [person.id] : []));
    try {
      const result = await mutation.mutateAsync(ids);
      onSettled(result.failed.map((failure) => failure.id));
    } catch {
      // Unexpected failures leave the selection and the confirmation untouched.
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={close}>
      <AlertDialogContent>
        {report ? (
          <>
            <AlertDialogHeader>
              <AlertDialogTitle>{report.failed.length === 0 ? t("doneTitle") : t("partialTitle")}</AlertDialogTitle>
              <AlertDialogDescription>
                {t("summary", { deleted: report.deleted.length, failed: report.failed.length })}
              </AlertDialogDescription>
            </AlertDialogHeader>
            {report.failed.length > 0 && (
              <ul className="max-h-48 list-disc space-y-1 overflow-y-auto pl-5 text-sm" aria-label={t("failedList")}>
                {report.failed.map((failure) => (
                  <li key={failure.id}>
                    {nameOf(failure.id)}: {errorText(failure.error, t(`reason.${failureReason(failure.error)}`))}
                  </li>
                ))}
              </ul>
            )}
            <AlertDialogFooter>
              <AlertDialogCancel>{t("close")}</AlertDialogCancel>
            </AlertDialogFooter>
          </>
        ) : (
          <>
            <AlertDialogHeader>
              <AlertDialogTitle>{t("confirmTitle", { count: people.length })}</AlertDialogTitle>
              <AlertDialogDescription>{t("confirmDescription")}</AlertDialogDescription>
            </AlertDialogHeader>
            <ul className="max-h-48 list-disc space-y-1 overflow-y-auto pl-5 text-sm" aria-label={t("list")}>
              {people.map((person) => (
                <li key={person.id}>{person.displayName ?? t("unknownPerson")}</li>
              ))}
            </ul>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={running}>{t("cancel")}</AlertDialogCancel>
              <Button
                type="button"
                variant="destructive"
                disabled={running || people.length === 0}
                onClick={() => void confirm()}
              >
                {running ? t("deleting") : t("delete")}
              </Button>
            </AlertDialogFooter>
          </>
        )}
      </AlertDialogContent>
    </AlertDialog>
  );
}
