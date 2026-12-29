"use client";

import { useForm, useSelector } from "@tanstack/react-form";
import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Button } from "@taskmigo/ui/Button";
import { formLinkVariants, FormInput, FormSelectTrigger } from "@taskmigo/ui/Form";
import { Label } from "@taskmigo/ui/Label";
import { Select, SelectContent, SelectItem, SelectValue } from "@taskmigo/ui/Select";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useSDK } from "@taskmigo/sdk-react";
import { WorkLink } from "#/internal/runtime/organization/WorkLink.tsx";
import { useReadOnlyWork, useWorkPath } from "#/internal/runtime/organization/work-organization.ts";
import { routes } from "#/routes.ts";
import { useQuery } from "@tanstack/react-query";
import { Form } from "#/internal/shared/Form.tsx";
import { isExpiredSession, unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { FormTimeZoneContext, useFormTimeZone } from "#/features/account/time-zone/use-time-zone.ts";
import { useLabel } from "#/features/ticketing/labels/use-label.ts";
import { isMarkdownDescription } from "#/features/ticketing/model.ts";
import { TicketFieldInputs } from "./TicketFieldInputs";
import { ticketFieldFamilies } from "./ticket-parts.ts";
import { useTicketFields } from "./use-ticket-fields.ts";
import {
  hasDateTime,
  initialFieldValues,
  readingProblem,
  readTicketCreation,
  type TicketValues,
} from "./ticket-form-values";
import { useCreateTicket } from "./ticket-queries";
import { TicketTypeBadge } from "#/features/ticketing/ticket-types/TicketTypeBadge.tsx";
import { propertyGrid, TicketWorkspace } from "./TicketWorkspace";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
import { useUnsavedChanges, useWarnBeforeLeaving } from "#/internal/runtime/unsaved-changes/unsaved-changes-context.ts";

export function CreateTicket() {
  const t = useTranslations("tickets.create");
  const sdk = useSDK();
  const label = useLabel();
  const errorText = useErrorText();

  const resource = useQuery({
    queryKey: ["ticketTypes"],
    gcTime: 0,
    queryFn: async ({ signal }) => unwrapSdkResult(await sdk.ticketTypes.list({}, { signal })),
  });

  const readOnly = useReadOnlyWork();
  const router = useRouter();
  const workPath = useWorkPath();
  const mutation = useCreateTicket();
  const { release } = useUnsavedChanges();
  const types = resource.data?.data.filter((type) => type.status === "ACTIVE" && type.currentTemplate) ?? [];
  const loadFailure = errorText(resource.error);
  const templateOf = (typeId: string) => types.find((type) => type.id === typeId)?.currentTemplate;
  const access = useTicketFields(ticketFieldFamilies.create);
  const defaultValues: TicketValues & { typeId: string } = { typeId: "", title: "", status: "", fields: {} };

  const form = useForm({
    defaultValues,
    validators: {
      onSubmit: ({ value }) =>
        readingProblem(() => readTicketCreation(value, access.shown(templateOf(value.typeId)?.fields ?? []), label)),
    },
    onSubmitInvalid: () => mutation.reset(),
    onSubmit: async ({ value }) => {
      const template = templateOf(value.typeId);
      if (!template) {
        return;
      }

      // The mutation keeps the error, and the form keeps its values.
      await mutation
        .mutateAsync(
          {
            ticketTypeId: value.typeId,
            expectedTemplateVersionId: template.id,
            ...readTicketCreation(value, access.shown(template.fields), label),
          },
          {
            // Skipped when the user has left meanwhile.
            onSuccess: () => {
              release();
              router.push(workPath(routes.tickets));
            },
          },
        )
        .catch(() => {});
    },
  });

  const typeId = useSelector(form.store, (state) => state.values.typeId);
  const problem = useSelector(form.store, (state) => state.errorMap.onSubmit);
  const selected = types.find((type) => type.id === typeId);
  const templateFields = selected?.currentTemplate?.fields ?? [];
  const fields = access.shown(templateFields);
  const blocked = access.blocked(templateFields);
  const hasDescription = fields.some((field) => isMarkdownDescription(field));
  const timeZone = useFormTimeZone(hasDateTime(fields));
  // The form stays closed until the next page replaces it, so that one Ticket is not created twice.
  const saving = mutation.isPending || mutation.isSuccess;

  const failure =
    problem ??
    (mutation.isError && !isExpiredSession(mutation.error) ? (errorText(mutation.error) ?? t("failed")) : undefined);

  useWarnBeforeLeaving(() => !form.state.isDefaultValue);

  const fieldInputs = (markdown: boolean) => (
    <form.Field name="fields">
      {(field) => (
        <TicketFieldInputs
          key={typeId}
          fields={fields}
          values={field.state.value}
          markdown={markdown}
          disabled={saving}
          onChange={(key, value) => field.handleChange((previous) => ({ ...previous, [key]: value }))}
        />
      )}
    </form.Field>
  );

  return (
    <FormTimeZoneContext value={timeZone}>
      <section aria-label={t("workspace")} className="min-w-0 space-y-6">
        <Form form={form} className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-2xl font-semibold tracking-tight">{t("title")}</h1>
            {types.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <WorkLink href={routes.tickets} data-discards-changes className={formLinkVariants("outline")}>
                  {t("cancel")}
                </WorkLink>
                <Button
                  disabled={!selected || saving || readOnly || blocked || access.loading(templateFields)}
                  type="submit"
                >
                  {saving ? t("creating") : t("title")}
                </Button>
              </div>
            )}
          </div>
          {failure && (
            <Alert variant="destructive">
              <AlertTitle>{t("failed")}</AlertTitle>
              <AlertDescription>{failure}</AlertDescription>
            </Alert>
          )}
          {blocked && (
            <Alert>
              <AlertTitle>{t("hiddenRequired")}</AlertTitle>
            </Alert>
          )}
          {resource.isPending && <p role="status">{t("loadingTypes")}</p>}
          {loadFailure && (
            <Alert variant="destructive">
              <AlertTitle>{t("loadTypesFailed")}</AlertTitle>
              <AlertDescription>
                {loadFailure}
                <Button type="button" variant="outline" className="mt-3" onClick={() => void resource.refetch()}>
                  {t("retry")}
                </Button>
              </AlertDescription>
            </Alert>
          )}
          {resource.isSuccess && !loadFailure && types.length === 0 && (
            <div className="space-y-3">
              <p>{t("noTypes")}</p>
              <WorkLink href={routes.tickets} className={formLinkVariants("outline")}>
                {t("cancel")}
              </WorkLink>
            </div>
          )}
          {resource.isSuccess && types.length > 0 && (
            <>
              <form.Field name="title">
                {(field) => (
                  <div className="space-y-2">
                    <Label htmlFor="work-title">{t("titleLabel")}</Label>
                    <FormInput
                      id="work-title"
                      value={field.state.value}
                      required
                      disabled={saving}
                      onChange={(event) => field.handleChange(event.target.value)}
                    />
                  </div>
                )}
              </form.Field>
              <TicketWorkspace
                editableDescription
                description={hasDescription && fieldInputs(true)}
                properties={
                  <div className={propertyGrid(hasDescription)}>
                    <div className="min-w-0 space-y-2">
                      <Label htmlFor="ticket-type">{t("ticketType")}</Label>
                      <Select
                        items={types.map((type) => ({ value: type.id, label: type.name }))}
                        value={typeId}
                        required
                        disabled={saving}
                        onValueChange={(value) => {
                          // Also called for the type that is already chosen, which must keep the entered values.
                          if (!value || value === typeId) {
                            return;
                          }

                          mutation.reset();
                          form.setFieldValue("typeId", value);
                          form.setFieldValue("fields", initialFieldValues(templateOf(value)?.fields ?? []));
                        }}
                      >
                        <FormSelectTrigger
                          id="ticket-type"
                          className="bg-background dark:bg-background dark:hover:bg-background"
                        >
                          <SelectValue>{selected ? <TicketTypeBadge type={selected} /> : t("chooseType")}</SelectValue>
                        </FormSelectTrigger>
                        <SelectContent>
                          {types.map((type) => (
                            <SelectItem key={type.id} value={type.id}>
                              <TicketTypeBadge type={type} surface="popover" />
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <form.Field name="status">
                      {(field) => (
                        <div className="min-w-0 space-y-2">
                          <Label htmlFor="work-status">{t("status")}</Label>
                          <FormInput
                            id="work-status"
                            value={field.state.value}
                            required
                            disabled={saving}
                            onChange={(event) => field.handleChange(event.target.value)}
                          />
                        </div>
                      )}
                    </form.Field>
                    {fieldInputs(false)}
                  </div>
                }
              />
            </>
          )}
        </Form>
      </section>
    </FormTimeZoneContext>
  );
}
