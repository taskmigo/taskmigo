"use client";

import { defineUIResource } from "#/internal/shared/ui-access/define.ts";
import { UIResource } from "#/internal/shared/ui-access/UiResource.tsx";
import { changeActions } from "#/features/shared/ui-access/actions.ts";
import { useShown } from "#/internal/shared/ui-access/ui-access-context.ts";
import { useForm, useSelector } from "@tanstack/react-form";
import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Badge } from "@taskmigo/ui/Badge";
import { Button } from "@taskmigo/ui/Button";
import { LockedInput } from "@taskmigo/ui/Form";
import { Label } from "@taskmigo/ui/Label";
import { Check, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { IdentityHeader } from "../IdentityHeader";
import { LabelEditor } from "../labels/LabelEditor";
import { labelPatch, validLabel } from "../labels/translations-model";
import { useLabel } from "../labels/use-label";
import { LifecycleBadge } from "../LifecycleBadge";
import { panel, panelActions, panelGrid } from "../panel";
import { ArchiveTicketField } from "./ArchiveTicketField";
import { DataTypeIcon } from "./DataTypeIcon";
import { fieldMutationFailure, type FieldDetails } from "./ticket-field-management-model";
import { useArchiveTicketField, useUpdateFieldLabels } from "./ticket-field-queries";
import { Form } from "#/internal/shared/Form.tsx";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
import { useWarnBeforeLeaving } from "#/internal/runtime/unsaved-changes/unsaved-changes-context.ts";
import { useReadOnlyWork } from "#/internal/runtime/organization/work-organization.ts";

const propertiesCard = defineUIResource({
  id: "ticket-fields.detail.properties",
  label: "Properties of a ticket field",
  context: "organization",
});

export function TicketFieldProperties({ saved }: { saved: FieldDetails }) {
  const t = useTranslations("ticketFields.properties");
  const types = useTranslations("ticketFields.dataTypes");
  const statusLabels = useTranslations("ticketAdministration");
  const failures = useTranslations("ticketFields.failure");
  const readOnlyWork = useReadOnlyWork();
  const canEdit = useShown(changeActions.editTicketField);
  const canArchive = useShown(changeActions.archiveTicketField);
  const showProperties = useShown(propertiesCard);
  // Without the action the labels are shown as in an archived Organization.
  const readOnly = readOnlyWork || !canEdit;
  const errorText = useErrorText();
  const label = useLabel();
  const mutation = useUpdateFieldLabels(saved);
  const archive = useArchiveTicketField(saved);

  const form = useForm({
    defaultValues: { labels: saved.labels },
    validators: { onChange: ({ value }) => (validLabel(value.labels.en) ? undefined : "invalid") },
    listeners: { onChange: () => mutation.reset() },
    onSubmit: async ({ value }) => {
      // The mutation keeps the error, and the form keeps its values.
      await mutation
        .mutateAsync(labelPatch(saved.labels, value.labels), {
          onSuccess: (updated) => form.reset({ labels: updated.labels }),
        })
        .catch(() => {});
    },
  });

  const canSubmit = useSelector(form.store, (state) => state.canSubmit);
  const patch = useSelector(form.store, (state) => labelPatch(saved.labels, state.values.labels));
  const changed = Object.keys(patch).length > 0;
  const pending = mutation.isPending || archive.isPending;
  useWarnBeforeLeaving(() => changed);

  return (
    <>
      <IdentityHeader
        icon={<DataTypeIcon dataType={saved.dataType} size="lg" />}
        name={label(saved.labels)}
        identifier={saved.key}
        status={<LifecycleBadge status={saved.status} label={statusLabels(saved.status)} />}
        action={
          canArchive &&
          !readOnlyWork &&
          saved.status === "ACTIVE" && <ArchiveTicketField archive={archive} disabled={mutation.isPending} />
        }
      />
      <div className={panelGrid}>
        {showProperties && (
          <Form form={form} className={`space-y-4 ${panel}`} aria-labelledby="field-properties">
            <h2 id="field-properties" className="font-semibold">
              {t("title")}
            </h2>
            <form.Field name="labels">
              {(field) => (
                <LabelEditor
                  fieldKey={saved.key}
                  targets={[{ id: "field", labels: field.state.value }]}
                  disabled={pending || readOnly}
                  onChange={([edited]) => {
                    if (edited) {
                      field.handleChange(edited.labels);
                    }
                  }}
                />
              )}
            </form.Field>
            <p className="text-sm text-muted-foreground">{t("missingTranslations")}</p>
            <div className="space-y-2">
              <Label htmlFor="field-key">{t("key")}</Label>
              <LockedInput id="field-key" className="font-mono" value={saved.key} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="field-data-type">{t("dataType")}</Label>
              <LockedInput id="field-data-type" value={types(saved.dataType)} />
            </div>
            <p className="text-sm text-muted-foreground">{t("immutable")}</p>
            {saved.status === "ARCHIVED" && <p className="text-sm text-muted-foreground">{t("archivedNote")}</p>}
            {mutation.isSuccess && (
              <p role="status" className="text-sm">
                {t("saved")}
              </p>
            )}
            {mutation.isError && (
              <Alert variant="destructive">
                <AlertTitle>{t("saveFailed")}</AlertTitle>
                <AlertDescription>
                  {errorText(mutation.error, failures(fieldMutationFailure(mutation.error)))}
                </AlertDescription>
              </Alert>
            )}
            {!readOnly && (
              <div className={panelActions}>
                <Button
                  variant="outline"
                  disabled={!changed || pending}
                  onClick={() => {
                    form.reset();
                    mutation.reset();
                  }}
                >
                  {t("cancel")}
                </Button>
                <Button type="submit" disabled={!changed || !canSubmit || pending}>
                  {mutation.isPending ? t("saving") : t("save")}
                </Button>
              </div>
            )}
          </Form>
        )}
        <UIResource
          id="ticket-fields.detail.capabilities"
          label="Query capabilities of a ticket field"
          context="organization"
        >
          <QueryCapabilities field={saved} />
        </UIResource>
      </div>
    </>
  );
}

function QueryCapabilities({ field }: { field: FieldDetails }) {
  const t = useTranslations("ticketFields.properties");

  return (
    <section className={`space-y-4 ${panel}`} aria-labelledby="field-capabilities">
      <h2 id="field-capabilities" className="font-semibold">
        {t("capabilities")}
      </h2>
      <dl className="text-sm">
        <div className="space-y-2 pb-4">
          <dt className="text-muted-foreground">{t("operators")}</dt>
          <dd className="flex flex-wrap gap-1.5">
            {field.operators.length === 0
              ? t("none")
              : field.operators.map((operator) => (
                  <Badge key={operator} variant="outline" className="font-mono">
                    {operator}
                  </Badge>
                ))}
          </dd>
        </div>
        {(["sortable", "nullable"] as const).map((capability) => (
          <div key={capability} className="flex items-center justify-between gap-3 border-t py-3">
            <dt className="text-muted-foreground">{t(capability)}</dt>
            <dd className="flex items-center gap-1.5">
              {field[capability] ? (
                <Check aria-hidden="true" className="size-4 text-x-success" />
              ) : (
                <X aria-hidden="true" className="size-4 text-muted-foreground" />
              )}
              {field[capability] ? t("yes") : t("no")}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
