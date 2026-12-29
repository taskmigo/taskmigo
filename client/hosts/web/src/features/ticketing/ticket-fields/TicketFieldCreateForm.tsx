"use client";

import { useForm } from "@tanstack/react-form";
import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Button } from "@taskmigo/ui/Button";
import { FormInput, FormSelectTrigger } from "@taskmigo/ui/Form";
import { Label } from "@taskmigo/ui/Label";
import { Select, SelectContent, SelectItem, SelectValue } from "@taskmigo/ui/Select";
import type { LocalizedLabels } from "@taskmigo/protocol";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { Form } from "#/internal/shared/Form.tsx";
import { useReadOnlyWork, useWorkPath } from "#/internal/runtime/organization/work-organization.ts";
import { ticketFieldPath } from "#/routes.ts";
import {
  fieldDataType,
  fieldKeyPattern,
  fieldMutationFailure,
  validFieldKey,
  type FieldDataType,
} from "./ticket-field-management-model";
import { useCreateTicketField } from "./ticket-field-queries";
import { LabelEditor } from "../labels/LabelEditor";
import { validLabel } from "../labels/translations-model";
import { panel, panelActions } from "../panel";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
import { useUnsavedChanges, useWarnBeforeLeaving } from "#/internal/runtime/unsaved-changes/unsaved-changes-context.ts";

export function TicketFieldCreateForm({ onCancel }: { onCancel: () => void }) {
  const workPath = useWorkPath();
  const t = useTranslations("ticketFields.create");
  const types = useTranslations("ticketFields.dataTypes");
  const failures = useTranslations("ticketFields.failure");
  const errorText = useErrorText();
  const options = fieldDataType.options.map((value) => ({ value, label: types(value) }));
  const readOnly = useReadOnlyWork();
  const router = useRouter();
  const mutation = useCreateTicketField();
  const { release } = useUnsavedChanges();

  const defaultValues: { key: string; labels: LocalizedLabels; dataType: FieldDataType | "" } = {
    key: "",
    labels: { en: "" },
    dataType: "",
  };

  const check = ({ value }: { value: typeof defaultValues }) =>
    validFieldKey(value.key) && validLabel(value.labels.en) && value.dataType ? undefined : t("invalid");

  const form = useForm({
    defaultValues,
    validators: { onMount: check, onChange: check },
    listeners: { onChange: () => mutation.reset() },
    onSubmit: async ({ value }) => {
      if (!value.dataType) {
        return;
      }
      try {
        await mutation.mutateAsync(
          { ...value, dataType: value.dataType },
          {
            // Skipped when the user has left meanwhile.
            onSuccess: (created) => {
              release();
              router.push(workPath(ticketFieldPath(created.id)));
            },
          },
        );
      } catch {
        // Mutation state retains the error and the form retains its values.
        return;
      }
    },
  });

  // Stays set after success, until the page of the new Field opens.
  const saving = mutation.isPending || mutation.isSuccess;
  useWarnBeforeLeaving(() => !form.state.isDefaultValue);

  return (
    <section className="space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">{t("title")}</h1>
      <Form form={form} className="space-y-6">
        <div className={`space-y-4 ${panel}`}>
          <h2 className="font-semibold">{t("properties")}</h2>
          <div className="grid gap-4 md:grid-cols-2">
            <form.Field name="key">
              {(field) => (
                <div className="min-w-0 space-y-2">
                  <Label htmlFor="new-field-key">{t("key")}</Label>
                  <FormInput
                    id="new-field-key"
                    value={field.state.value}
                    required
                    maxLength={200}
                    pattern={fieldKeyPattern}
                    aria-describedby="new-field-key-help"
                    disabled={saving}
                    onBlur={field.handleBlur}
                    onChange={(event) => field.handleChange(event.target.value)}
                  />
                  <p id="new-field-key-help" className="text-sm text-muted-foreground">
                    {t("keyHelp")}
                  </p>
                </div>
              )}
            </form.Field>
            <form.Field name="dataType">
              {(field) => (
                <div className="min-w-0 space-y-2">
                  <Label htmlFor="new-field-data-type">{t("dataType")}</Label>
                  <Select
                    items={options}
                    value={field.state.value}
                    required
                    disabled={saving}
                    onValueChange={(value) => {
                      const parsed = fieldDataType.safeParse(value);
                      field.handleChange(parsed.success ? parsed.data : "");
                    }}
                  >
                    <FormSelectTrigger id="new-field-data-type" aria-describedby="new-field-type-help">
                      <SelectValue placeholder={t("chooseDataType")} />
                    </FormSelectTrigger>
                    <SelectContent>
                      {options.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p id="new-field-type-help" className="text-sm text-muted-foreground">
                    {t("dataTypeHelp")}
                  </p>
                </div>
              )}
            </form.Field>
          </div>
          <form.Subscribe selector={(state) => state.values.key}>
            {(key) => (
              <form.Field name="labels">
                {(field) => (
                  <LabelEditor
                    fieldKey={key}
                    targets={[{ id: "field", labels: field.state.value }]}
                    disabled={saving}
                    onChange={([edited]) => {
                      if (edited) {
                        field.handleChange(edited.labels);
                      }
                    }}
                  />
                )}
              </form.Field>
            )}
          </form.Subscribe>
        </div>
        <form.Subscribe selector={(state) => state.canSubmit}>
          {(canSubmit) => (
            <div className={panelActions}>
              <Button type="button" variant="outline" disabled={saving} onClick={onCancel}>
                {t("cancel")}
              </Button>
              <Button type="submit" disabled={!canSubmit || saving || readOnly}>
                {saving ? t("creating") : t("title")}
              </Button>
            </div>
          )}
        </form.Subscribe>
        {mutation.isError && (
          <Alert variant="destructive">
            <AlertTitle>{t("failed")}</AlertTitle>
            <AlertDescription>
              {errorText(mutation.error, failures(fieldMutationFailure(mutation.error)))}
            </AlertDescription>
          </Alert>
        )}
      </Form>
    </section>
  );
}
