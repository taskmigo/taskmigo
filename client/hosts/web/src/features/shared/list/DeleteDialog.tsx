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
import type { DialogControl } from "@taskmigo/ui/Dialogs";
import { SdkRequestError } from "#/internal/shared/resources/sdk-result.ts";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
import type { DeletionReport } from "./delete-each.ts";

type Item = { id?: string | null | undefined; displayName?: string | null | undefined };

/** Where the copy for one kind of record lives. */
type Copy = "people.delete" | "accessResources.groups.delete" | "accessResources.roles.delete";

function failureReason(error: unknown): "unavailable" | "incomplete" | "failed" {
  if (!(error instanceof SdkRequestError)) {
    return "incomplete";
  }

  return error.status === 403 || error.status === 404 ? "unavailable" : "failed";
}

/** Confirms deleting the listed records, then reports each one that could not be deleted. */
export function DeleteDialog({
  copy,
  items,
  remove,
  onSettled,
  dialog,
}: {
  copy: Copy;
  items: readonly Item[];
  remove: (ids: readonly string[]) => Promise<DeletionReport>;
  /** Called after every attempt with the ids that could not be deleted. */
  onSettled: (failedIds: string[]) => void;
  dialog: DialogControl;
}) {
  const t = useTranslations(copy);
  const errorText = useErrorText();
  const [report, setReport] = useState<DeletionReport>();
  const nameOf = (id: string) => items.find((item) => item.id === id)?.displayName ?? t("unknown");

  // An unexpected failure leaves the selection and the confirmation untouched.
  const confirm = async () =>
    dialog.run(async () => {
      const result = await remove(items.flatMap((item) => (item.id ? [item.id] : [])));
      setReport(result);
      onSettled(result.failed.map((failure) => failure.id));
    });

  return (
    <AlertDialog {...dialog.root}>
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
              <AlertDialogTitle>{t("confirmTitle", { count: items.length })}</AlertDialogTitle>
              <AlertDialogDescription>{t("confirmDescription")}</AlertDialogDescription>
            </AlertDialogHeader>
            <ul className="max-h-48 list-disc space-y-1 overflow-y-auto pl-5 text-sm" aria-label={t("list")}>
              {items.map((item) => (
                <li key={item.id}>{item.displayName ?? t("unknown")}</li>
              ))}
            </ul>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={dialog.pending}>{t("cancel")}</AlertDialogCancel>
              <Button
                type="button"
                variant="destructive"
                disabled={dialog.pending || items.length === 0}
                onClick={() => void confirm()}
              >
                {dialog.pending ? t("deleting") : t("delete")}
              </Button>
            </AlertDialogFooter>
          </>
        )}
      </AlertDialogContent>
    </AlertDialog>
  );
}
