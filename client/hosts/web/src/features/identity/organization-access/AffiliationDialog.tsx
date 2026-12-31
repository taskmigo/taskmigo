"use client";

import { useForm, useSelector } from "@tanstack/react-form";
import type { AffiliationRecord, EngagementType } from "@taskmigo/protocol";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Button } from "@taskmigo/ui/Button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@taskmigo/ui/Dialog";
import type { DialogControl } from "@taskmigo/ui/Dialogs";
import { FormInput, FormSelectTrigger } from "@taskmigo/ui/Form";
import { Label } from "@taskmigo/ui/Label";
import { Select, SelectContent, SelectItem, SelectValue } from "@taskmigo/ui/Select";
import { useTranslations } from "next-intl";
import { useId } from "react";
import { Form } from "#/internal/shared/Form.tsx";
import { SdkRequestError } from "#/internal/shared/resources/sdk-result.ts";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
import { type Days, effectOnRepresentations, engagementTypes, periodProblem, todayInUtc } from "./affiliation-model.ts";
import type { AffiliationStore, AffiliationValues } from "./affiliation-store.ts";

export type AffiliationKind = "membership" | "engagement";

const failures = new Map([
  [400, "invalid"],
  [403, "refused"],
  [404, "unavailable"],
  [409, "conflict"],
] as const);

/** Adds a record, changes its days or ends it. It stays open with the reason when the change is refused. */
export function AffiliationDialog({
  action,
  kind,
  store,
  record,
  keepsAccess,
  representations = [],
  dialog,
}: {
  action: "add" | "edit" | "end";
  kind: AffiliationKind;
  store: AffiliationStore;
  /** The record that changes; none while one is added. */
  record?: AffiliationRecord;
  /**
   * The person has Groups or Roles here, which ending a membership leaves them. Undefined when that cannot be read, and
   * false for an engagement.
   */
  keepsAccess: boolean | undefined;
  /** The representations of a member of a Project, which follow the days of their membership. */
  representations?: readonly (Days & { membershipId: string })[];
  dialog: DialogControl;
}) {
  const t = useTranslations("affiliations");
  const client = useQueryClient();
  const errorText = useErrorText();
  const typeId = useId();
  const startId = useId();
  const endId = useId();

  const mutation = useMutation({
    mutationFn: async (values: AffiliationValues) => (record ? store.change(record, values) : store.add(values)),
    onSettled: async () => client.invalidateQueries({ queryKey: store.queryKey }),
  });

  const form = useForm({
    defaultValues: {
      type: record?.engagementType ?? ("EMPLOYEE" as EngagementType),
      startDate: record?.startDate ?? todayInUtc(),
      endDate: action === "end" ? todayInUtc() : (record?.endDate ?? ""),
    },
    validators: {
      onChange: ({ value }) => periodProblem(value.startDate, value.endDate, record),
      onMount: ({ value }) => periodProblem(value.startDate, value.endDate, record),
    },
    listeners: { onChange: () => dialog.clearError() },
    onSubmit: async ({ value }) =>
      dialog.run(async () => {
        await mutation.mutateAsync(value);
        dialog.close();
      }),
  });

  const canSubmit = useSelector(form.store, (state) => state.canSubmit && (action !== "edit" || !state.isDefaultValue));

  const problem = useSelector(form.store, (state) =>
    periodProblem(state.values.startDate, state.values.endDate, record),
  );

  const values = useSelector(form.store, (state) => state.values);
  const days = { startDate: values.startDate, ...(values.endDate && { endDate: values.endDate }) };

  // What was just saved is read again while the dialog is still open.
  const effect =
    record && !problem && !dialog.pending ? effectOnRepresentations(record, days, representations) : undefined;

  const types = engagementTypes.map((value) => ({ value, label: t(`types.${value}`) }));
  const status = dialog.error instanceof SdkRequestError ? dialog.error.status : undefined;
  // Without an answer, or with a server error, the record may have been saved.
  const refused = status !== undefined && status < 500;
  const submitLabel = { add: "add", edit: "save", end: "end" } as const;

  return (
    <Dialog {...dialog.root}>
      <DialogContent>
        <Form form={form} className="min-w-0 space-y-4">
          <DialogHeader>
            <DialogTitle className="pr-6">{t(`${kind}.${action}Title`)}</DialogTitle>
            <DialogDescription>{t("daysNote")}</DialogDescription>
          </DialogHeader>
          {dialog.error !== undefined && dialog.error !== null && (
            <Alert variant="destructive">
              <AlertTitle>{t(refused ? "saveFailed" : "unconfirmedTitle")}</AlertTitle>
              <AlertDescription>
                {errorText(
                  dialog.error,
                  store.place === "project" && (status === 403 || status === 409)
                    ? t(status === 403 ? "projectRefused" : "projectConflict")
                    : t(`failure.${failures.get(status as 400) ?? "unconfirmed"}`),
                )}
              </AlertDescription>
            </Alert>
          )}
          {action === "end" && kind === "membership" && keepsAccess !== false && (
            <Alert>
              <AlertTitle>{t(keepsAccess ? "keepsAccess" : "mayKeepAccess")}</AlertTitle>
            </Alert>
          )}
          {effect?.cut && !effect.stranded && (
            <Alert>
              <AlertTitle>{t(action === "end" ? "endsRepresentation" : "cutsRepresentation")}</AlertTitle>
            </Alert>
          )}
          {effect?.removed && !effect.stranded && (
            <Alert>
              <AlertTitle>{t("removesUpcomingRepresentation")}</AlertTitle>
            </Alert>
          )}
          {effect?.stranded && (
            <p role="alert" className="text-sm text-destructive">
              {t("strandsRepresentation")}
            </p>
          )}
          {kind === "engagement" && action === "add" && (
            <form.Field name="type">
              {(field) => (
                <div className="min-w-0 space-y-2">
                  <Label htmlFor={typeId}>{t("type")}</Label>
                  <Select
                    items={types}
                    value={field.state.value}
                    disabled={dialog.pending}
                    onValueChange={(next) => {
                      if (next) {
                        field.handleChange(next as EngagementType);
                      }
                    }}
                  >
                    <FormSelectTrigger id={typeId}>
                      <SelectValue />
                    </FormSelectTrigger>
                    <SelectContent>
                      {types.map((item) => (
                        <SelectItem key={item.value} value={item.value}>
                          {item.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </form.Field>
          )}
          {action !== "end" && (
            <form.Field name="startDate">
              {(field) => (
                <div className="min-w-0 space-y-2">
                  <Label htmlFor={startId}>{t("startDate")}</Label>
                  <FormInput
                    id={startId}
                    type="date"
                    required
                    disabled={dialog.pending}
                    value={field.state.value}
                    aria-invalid={problem === "startedStaysStarted" || problem === "startRequired"}
                    onChange={(event) => field.handleChange(event.target.value)}
                  />
                  {(problem === "startedStaysStarted" || problem === "startRequired") && (
                    <p role="alert" className="text-sm text-destructive">
                      {t(problem)}
                    </p>
                  )}
                </div>
              )}
            </form.Field>
          )}
          <form.Field name="endDate">
            {(field) => (
              <div className="min-w-0 space-y-2">
                <Label htmlFor={endId}>{t(action === "end" ? "lastDay" : "endDate")}</Label>
                <FormInput
                  id={endId}
                  type="date"
                  required={action === "end"}
                  aria-invalid={problem === "endBeforeStart" || problem === "endedStaysEnded"}
                  disabled={dialog.pending}
                  value={field.state.value}
                  onChange={(event) => field.handleChange(event.target.value)}
                />
                {(problem === "endBeforeStart" || problem === "endedStaysEnded") && (
                  <p role="alert" className="text-sm text-destructive">
                    {t(problem)}
                  </p>
                )}
              </div>
            )}
          </form.Field>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={dialog.pending} onClick={() => dialog.close()}>
              {t("cancel")}
            </Button>
            <Button type="submit" disabled={!canSubmit || dialog.pending || effect?.stranded}>
              {t(dialog.pending ? "saving" : submitLabel[action])}
            </Button>
          </DialogFooter>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
