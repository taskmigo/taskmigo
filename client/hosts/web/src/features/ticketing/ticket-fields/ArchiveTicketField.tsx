"use client";

import { Button } from "@taskmigo/ui/Button";
import { useDialogs } from "@taskmigo/ui/Dialogs";
import { Archive } from "lucide-react";
import { useTranslations } from "next-intl";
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
  const { confirm, isOpen } = useDialogs();

  const ask = async () =>
    confirm({
      title: t("archiveTitle"),
      description: t("archiveDescription"),
      confirmLabel: t("archiveConfirm"),
      cancelLabel: t("cancel"),
      onConfirm: archive.mutateAsync,
      pendingLabel: t("archiving"),
      failure: (error) => ({
        title: t("archiveFailed"),
        description: errorText(error, failures(fieldMutationFailure(error))),
      }),
    });

  return (
    <Button
      variant="destructive-outline"
      className="max-sm:w-full"
      aria-haspopup="dialog"
      aria-expanded={isOpen}
      disabled={disabled || archive.isPending}
      onClick={() => void ask()}
    >
      <Archive aria-hidden="true" />
      {t("archive")}
    </Button>
  );
}
