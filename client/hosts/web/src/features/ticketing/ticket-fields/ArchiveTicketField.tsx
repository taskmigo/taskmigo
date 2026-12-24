"use client";

import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@taskmigo/ui/AlertDialog";
import { Button } from "@taskmigo/ui/Button";
import { Archive } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { fieldMutationFailure } from "./ticket-field-management-model";
import type { useArchiveTicketField } from "./ticket-field-queries";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";

/** Archiving cannot be undone, so it always asks first and never submits unsaved label edits. */
export function ArchiveTicketField({
  archive,
  disabled,
}: {
  archive: ReturnType<typeof useArchiveTicketField>;
  disabled: boolean;
}) {
  const t = useTranslations("ticketFields.properties");
  const failures = useTranslations("ticketFields.failure");
  const errorText = useErrorText();
  const [open, setOpen] = useState(false);
  const inFlight = useRef(false);

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (!inFlight.current) {
          setOpen(next);
        }
      }}
    >
      <AlertDialogTrigger
        render={
          <Button variant="destructive-outline" className="max-sm:w-full" disabled={disabled || archive.isPending} />
        }
      >
        <Archive aria-hidden="true" />
        {t("archive")}
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("archiveTitle")}</AlertDialogTitle>
          <AlertDialogDescription>{t("archiveDescription")}</AlertDialogDescription>
        </AlertDialogHeader>
        {archive.isError && (
          <Alert variant="destructive">
            <AlertTitle>{t("archiveFailed")}</AlertTitle>
            <AlertDescription>
              {errorText(archive.error, failures(fieldMutationFailure(archive.error)))}
            </AlertDescription>
          </Alert>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={archive.isPending}>{t("cancel")}</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={disabled || archive.isPending}
            onClick={() => {
              if (inFlight.current) {
                return;
              }

              inFlight.current = true;

              void archive
                .mutateAsync()
                .then(() => setOpen(false))
                .catch(() => {})
                .finally(() => {
                  inFlight.current = false;
                });
            }}
          >
            {archive.isPending ? t("archiving") : t("archiveConfirm")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
