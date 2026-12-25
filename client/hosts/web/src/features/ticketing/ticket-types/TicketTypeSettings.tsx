"use client";

import { useForm, useSelector } from "@tanstack/react-form";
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
} from "@taskmigo/ui/AlertDialog";
import { Button } from "@taskmigo/ui/Button";
import { FormInput, FormSelectTrigger, LockedInput } from "@taskmigo/ui/Form";
import { Label } from "@taskmigo/ui/Label";
import { Select, SelectContent, SelectItem, SelectValue } from "@taskmigo/ui/Select";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Form } from "#/internal/shared/Form.tsx";
import { isExpiredSession } from "#/internal/shared/resources/sdk-result.ts";
import { panel, panelActions, panelGrid } from "../panel";
import { TicketTypeAppearanceForm } from "./TicketTypeAppearanceForm";
import {
  typeMutationFailure,
  typeStatus,
  typeUpdate,
  type ManagedTicketType,
  type TypeStatus,
} from "./ticket-type-management-model";
import { useUpdateTicketType } from "./ticket-type-queries";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
import { useWarnBeforeLeaving } from "#/internal/runtime/unsaved-changes/unsaved-changes-context.ts";

const editableValues = ({ name, status }: ManagedTicketType) => ({ name, status });
const statusValues = ["ACTIVE", "RETIRED"] satisfies TypeStatus[];

export function TicketTypeSettings({ initial }: { initial: ManagedTicketType }) {
  const t = useTranslations("ticketTypes.settings");
  const names = useTranslations("ticketTypes.statusName");
  const failures = useTranslations("ticketTypes.failure");
  const statuses = statusValues.map((value) => ({ value, label: names(value) }));
  const errorText = useErrorText();
  const [saved, setSaved] = useState(initial);
  const [confirming, setConfirming] = useState(false);

  const mutation = useUpdateTicketType(saved.id, (updated) => {
    if (updated.id !== saved.id || updated.key !== saved.key) {
      throw new Error("Unexpected Ticket Type identity.");
    }

    return updated;
  });

  const form = useForm({
    defaultValues: editableValues(saved),
    validators: { onChange: ({ value }) => (value.name.trim() ? undefined : "blank") },
    listeners: { onChange: () => mutation.reset() },
    onSubmit: async ({ value }) => {
      if (saved.status === "ACTIVE" && value.status === "RETIRED") {
        setConfirming(true);
      } else {
        await save();
      }
    },
  });

  const changed = useSelector(form.store, (state) => !state.isDefaultValue);
  const canSubmit = useSelector(form.store, (state) => state.canSubmit);
  const saving = mutation.isPending;
  const failure = mutation.isError && !isExpiredSession(mutation.error);
  useWarnBeforeLeaving(() => !form.state.isDefaultValue);

  async function save() {
    const { name, status } = form.state.values;

    // The mutation keeps the error, and the form keeps its values.
    await mutation
      .mutateAsync(typeUpdate(saved, name, status), {
        onSuccess: (updated) => {
          // The saved values must change first, because `defaultValues` comes from them.
          setSaved(updated);
          form.reset(editableValues(updated));
        },
      })
      .catch(() => {});
  }

  return (
    <div className={panelGrid}>
      <Form form={form} className={`space-y-4 ${panel}`} aria-labelledby="type-properties">
        <h2 id="type-properties" className="font-semibold">
          {t("properties")}
        </h2>
        <div className="space-y-4">
          <form.Field name="name">
            {(field) => (
              <div className="min-w-0 space-y-2">
                <Label htmlFor="type-name">{t("name")}</Label>
                <FormInput
                  id="type-name"
                  value={field.state.value}
                  required
                  disabled={saving || confirming}
                  onChange={(event) => field.handleChange(event.target.value)}
                />
              </div>
            )}
          </form.Field>
          <form.Field name="status">
            {(field) => (
              <div className="min-w-0 space-y-2">
                <Label htmlFor="type-status">{t("status")}</Label>
                <Select
                  items={statuses}
                  value={field.state.value}
                  disabled={saving || confirming}
                  onValueChange={(value) => {
                    const parsed = typeStatus.safeParse(value);
                    if (parsed.success) {
                      field.handleChange(parsed.data);
                    }
                  }}
                >
                  <FormSelectTrigger id="type-status">
                    <SelectValue />
                  </FormSelectTrigger>
                  <SelectContent>
                    {statuses.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {saved.status === "RETIRED" && <p className="text-sm text-muted-foreground">{t("retiredNote")}</p>}
              </div>
            )}
          </form.Field>
          <div className="min-w-0 space-y-2">
            <Label htmlFor="type-key">{t("key")}</Label>
            <LockedInput id="type-key" className="font-mono" value={saved.key} />
          </div>
        </div>
        {mutation.isSuccess && (
          <p role="status" className="text-sm">
            {t("saved")}
          </p>
        )}
        {failure && (
          <Alert variant="destructive">
            <AlertTitle>{t("saveFailed")}</AlertTitle>
            <AlertDescription>
              {errorText(mutation.error, failures(typeMutationFailure(mutation.error)))}
            </AlertDescription>
          </Alert>
        )}
        <div className={panelActions}>
          <Button
            variant="outline"
            disabled={!changed || saving}
            onClick={() => {
              form.reset();
              mutation.reset();
            }}
          >
            {t("cancel")}
          </Button>
          <Button type="submit" disabled={!changed || !canSubmit || saving}>
            {saving ? t("saving") : t("save")}
          </Button>
        </div>
      </Form>
      <TicketTypeAppearanceForm type={saved} />
      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("retireTitle")}</AlertDialogTitle>
            <AlertDialogDescription>{t("retireConfirm")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("keepEditing")}</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                // The button still takes clicks while the dialog fades out.
                if (confirming) {
                  setConfirming(false);
                  void save();
                }
              }}
            >
              {t("confirmRetirement")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
