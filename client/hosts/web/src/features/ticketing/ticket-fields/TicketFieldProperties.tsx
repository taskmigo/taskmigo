"use client";

import { useForm } from "@tanstack/react-form";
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
import { Badge } from "@taskmigo/ui/Badge";
import { Button } from "@taskmigo/ui/Button";
import { FormInput } from "@taskmigo/ui/Form";
import { Label } from "@taskmigo/ui/Label";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { fieldMutationFailure, validFieldLabel, type FieldDetails } from "./ticket-field-management-model";
import { useArchiveTicketField, useRenameTicketField } from "./ticket-field-queries";

export function TicketFieldProperties({ saved }: { saved: FieldDetails }) {
  const t = useTranslations("ticketFields.properties");
  const types = useTranslations("ticketFields.dataTypes");
  const statusLabels = useTranslations("ticketFields.status");
  const failures = useTranslations("ticketFields.failure");
  const mutation = useRenameTicketField(saved);
  const archive = useArchiveTicketField(saved);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const archiveInFlight = useRef(false);

  const form = useForm({
    defaultValues: { label: saved.label },
    validators: {
      onChange: ({ value }) => (validFieldLabel(value.label) ? undefined : t("nameRequired")),
    },
    onSubmit: async ({ value, formApi }) => {
      if (value.label === saved.label) {
        return;
      }
      try {
        const updated = await mutation.mutateAsync(value.label);
        formApi.reset({ label: updated.label });
      } catch {
        // Mutation state retains the error and the form retains its values.
        return;
      }
    },
  });

  return (
    <>
      <form
        className="space-y-4 rounded-lg border p-4"
        onSubmit={(event) => {
          event.preventDefault();
          void form.handleSubmit();
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">{t("title")}</h2>
          <Badge variant="secondary">{statusLabels(saved.status)}</Badge>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="min-w-0 space-y-2">
            <Label htmlFor="field-key">{t("key")}</Label>
            <FormInput id="field-key" value={saved.key} readOnly />
          </div>
          <form.Field name="label">
            {(field) => (
              <div className="min-w-0 space-y-2">
                <Label htmlFor="field-name">{t("name")}</Label>
                <FormInput
                  id="field-name"
                  value={field.state.value}
                  required
                  maxLength={200}
                  disabled={mutation.isPending || archive.isPending}
                  onBlur={field.handleBlur}
                  onChange={(event) => {
                    mutation.reset();
                    field.handleChange(event.target.value);
                  }}
                />
              </div>
            )}
          </form.Field>
          <div className="min-w-0 space-y-2">
            <Label htmlFor="field-data-type">{t("dataType")}</Label>
            <FormInput id="field-data-type" value={types(saved.dataType)} readOnly />
          </div>
        </div>
        {saved.status === "ARCHIVED" && <p className="text-sm text-muted-foreground">{t("archivedNote")}</p>}
        <form.Subscribe selector={(state) => [state.values.label, state.canSubmit, state.isSubmitting] as const}>
          {([label, canSubmit, submitting]) => (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="submit"
                disabled={
                  !canSubmit ||
                  submitting ||
                  mutation.isPending ||
                  archive.isPending ||
                  archiveOpen ||
                  label === saved.label ||
                  !validFieldLabel(label)
                }
              >
                {submitting ? t("saving") : t("save")}
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={label === saved.label || submitting || mutation.isPending || archive.isPending}
                onClick={() => {
                  form.reset({ label: saved.label });
                  mutation.reset();
                }}
              >
                {t("cancel")}
              </Button>
            </div>
          )}
        </form.Subscribe>
        {mutation.isSuccess && (
          <p role="status" className="text-sm">
            {t("saved")}
          </p>
        )}
        {mutation.isError && (
          <Alert variant="destructive">
            <AlertTitle>{t("saveFailed")}</AlertTitle>
            <AlertDescription>{failures(fieldMutationFailure(mutation.error))}</AlertDescription>
          </Alert>
        )}
      </form>
      {saved.status !== "ARCHIVED" && (
        <AlertDialog
          open={archiveOpen}
          onOpenChange={(open) => {
            if (!archiveInFlight.current) {
              setArchiveOpen(open);
            }
          }}
        >
          <AlertDialogTrigger
            render={<Button type="button" variant="destructive" disabled={mutation.isPending || archive.isPending} />}
          >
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
                <AlertDescription>{failures(fieldMutationFailure(archive.error))}</AlertDescription>
              </Alert>
            )}
            <AlertDialogFooter>
              <AlertDialogCancel disabled={archive.isPending}>{t("cancel")}</AlertDialogCancel>
              <AlertDialogAction
                variant="destructive"
                disabled={archive.isPending || mutation.isPending}
                onClick={() => {
                  if (archiveInFlight.current) {
                    return;
                  }

                  archiveInFlight.current = true;

                  void archive
                    .mutateAsync()
                    .then(() => setArchiveOpen(false))
                    .catch(() => {})
                    .finally(() => {
                      archiveInFlight.current = false;
                    });
                }}
              >
                {archive.isPending ? t("archiving") : t("archiveConfirm")}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
      <section className="space-y-4 rounded-lg border p-4">
        <h2 className="font-semibold">{t("capabilities")}</h2>
        <dl className="space-y-3 text-sm">
          <div className="space-y-1">
            <dt className="text-muted-foreground">{t("operators")}</dt>
            <dd className="break-words">{saved.operators.join(", ") || t("none")}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">{t("sortable")}</dt>
            <dd>{saved.sortable ? t("yes") : t("no")}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">{t("nullable")}</dt>
            <dd>{saved.nullable ? t("yes") : t("no")}</dd>
          </div>
        </dl>
      </section>
    </>
  );
}
