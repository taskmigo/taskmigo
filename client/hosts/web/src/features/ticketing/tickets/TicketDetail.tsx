"use client";

import { useForm, useSelector } from "@tanstack/react-form";
import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Badge } from "@taskmigo/ui/Badge";
import { Button } from "@taskmigo/ui/Button";
import { FormInput } from "@taskmigo/ui/Form";
import { Label } from "@taskmigo/ui/Label";
import { MarkdownContent } from "@taskmigo/ui/Markdown";
import { useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { useSDK } from "@taskmigo/sdk-react";
import { useQuery } from "@tanstack/react-query";
import { Form } from "#/internal/shared/Form.tsx";
import { isExpiredSession, unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { Instant } from "#/features/account/time-zone/Instant.tsx";
import { FormTimeZoneContext, useFormTimeZone } from "#/features/account/time-zone/use-time-zone.ts";
import { useLabel } from "#/features/ticketing/labels/use-label.ts";
import { isMarkdownDescription, type Ticket, type TicketType } from "#/features/ticketing/model.ts";
import { hasDrafts, initialDiscussions } from "../discussions/discussion-state";
import { TicketActivity } from "./TicketActivity";
import { TicketFieldInputs } from "./TicketFieldInputs";
import { ticketFieldFamilies, ticketParts } from "./ticket-parts.ts";
import { useTicketFields } from "./use-ticket-fields.ts";
import {
  hasDateTime,
  initialFieldValues,
  optionText,
  readingProblem,
  readTicketPatch,
  selectedKeys,
  type TemplateField,
  type TicketValues,
} from "./ticket-form-values";
import { useUpdateTicket } from "./ticket-queries";
import { TicketTypeBadge } from "#/features/ticketing/ticket-types/TicketTypeBadge.tsx";
import { propertyGrid, TicketWorkspace } from "./TicketWorkspace";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
import { useWarnBeforeLeaving } from "#/internal/runtime/unsaved-changes/unsaved-changes-context.ts";
import { useReadOnlyWork } from "#/internal/runtime/organization/work-organization.ts";
import { useShown } from "#/internal/shared/ui-access/ui-access-context.ts";

function TicketFieldValue({ field, value }: { field: TemplateField; value: unknown }) {
  const label = useLabel();
  if (value === undefined || value === null) {
    return "—";
  }
  if (field.dataType === "ENUM") {
    const keys = selectedKeys(value);

    return Array.isArray(value) ? (
      <ul className="flex flex-wrap gap-1.5">
        {keys.map((key) => (
          <li key={key} className="max-w-full">
            <Badge variant="secondary" className="h-auto min-h-5 max-w-full break-words whitespace-normal">
              {optionText(field, key, label)}
            </Badge>
          </li>
        ))}
      </ul>
    ) : (
      keys.map((key) => optionText(field, key, label))
    );
  }
  if (isMarkdownDescription(field) && typeof value === "string") {
    return <MarkdownContent value={value} />;
  }

  if (field.dataType === "DATETIME") {
    return <Instant at={String(value)} precise="auto" />;
  }

  return String(value);
}

function TicketProperties({
  ticket,
  type,
  fields,
  activity,
}: {
  ticket: Ticket;
  type: TicketType | undefined;
  fields: TemplateField[];
  activity: ReactNode;
}) {
  const t = useTranslations("tickets.detail");
  const label = useLabel();
  const shown = useTicketFields(ticketFieldFamilies.detail).shown(fields);
  const description = shown.find((field) => isMarkdownDescription(field));

  return (
    <TicketWorkspace
      activity={activity}
      description={
        description && (
          <div className="space-y-3">
            <h2 className="font-semibold">{label(description.labels)}</h2>
            <div className="break-words">
              <TicketFieldValue field={description} value={ticket.customFields?.[description.key]} />
            </div>
          </div>
        )
      }
      properties={
        <dl className={propertyGrid(Boolean(description))}>
          <div className="min-w-0">
            <dt className="text-sm text-muted-foreground">{t("ticketType")}</dt>
            <dd className="mt-1">
              <TicketTypeBadge type={type} surface="card" />
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="text-sm text-muted-foreground">{t("status")}</dt>
            <dd className="mt-1 break-words">
              <Badge variant="secondary" className="h-auto min-h-5 max-w-full break-words whitespace-normal">
                {ticket.status}
              </Badge>
            </dd>
          </div>
          {shown
            .filter((field) => !isMarkdownDescription(field))
            .map((field) => (
              <div key={field.key} className="min-w-0">
                <dt className="text-sm break-words text-muted-foreground">{label(field.labels)}</dt>
                <dd className="mt-1 break-words">
                  <TicketFieldValue field={field} value={ticket.customFields?.[field.key]} />
                </dd>
              </div>
            ))}
        </dl>
      }
    />
  );
}

export function TicketDetail({
  id,
  renderTitle,
}: {
  id: string;
  renderTitle?: (state: { title?: string; loading: boolean }) => ReactNode;
}) {
  const t = useTranslations("tickets.detail");
  const readOnly = useReadOnlyWork();
  const sdk = useSDK();
  const errorText = useErrorText();

  const resource = useQuery({
    queryKey: ["tickets", id],
    gcTime: 0,
    queryFn: async ({ signal }) => unwrapSdkResult(await sdk.tickets.get({ id }, { signal })),
  });

  const [editing, setEditing] = useState(false);
  const canEdit = useShown(ticketParts.edit);
  // Kept here, so that editing the Ticket in between does not lose an unsent comment.
  const [discussions, setDiscussions] = useState(initialDiscussions);
  useWarnBeforeLeaving(() => hasDrafts(discussions));

  const typesResource = useQuery({
    queryKey: ["ticketTypes"],
    gcTime: 0,
    queryFn: async ({ signal }) => unwrapSdkResult(await sdk.ticketTypes.list({}, { signal })),
  });

  const types = typesResource.isSuccess ? typesResource.data.data : [];
  const data = resource.data?.data;

  if (resource.isPending) {
    return (
      <>
        {renderTitle?.({ loading: true })}
        <p role="status">{t("loading")}</p>
      </>
    );
  }
  if (resource.isError || !data) {
    return (
      <>
        {renderTitle?.({ loading: false })}
        <Alert variant="destructive">
          <AlertTitle>{errorText(resource.error, t("loadFailed"))}</AlertTitle>
          <AlertDescription>
            <Button variant="outline" onClick={() => void resource.refetch()}>
              {t("retry")}
            </Button>
          </AlertDescription>
        </Alert>
      </>
    );
  }
  const { ticket, template } = data;
  const type = types.find((item) => item.id === ticket.ticketTypeId);

  return (
    <section aria-label={t("workspace")} className="min-w-0 space-y-6">
      {renderTitle?.({ title: ticket.title, loading: false })}
      {editing && canEdit ? (
        <TicketEditor
          key={ticket.id}
          ticket={ticket}
          type={type}
          fields={template.fields}
          onCancel={() => setEditing(false)}
          onSaved={() => {
            setEditing(false);
            void resource.refetch();
          }}
        />
      ) : (
        <>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <h1 className="min-w-0 flex-1 text-2xl font-semibold tracking-tight break-words">{ticket.title}</h1>
            {/* The Ticket is read again after a save, or once back online. A form opened before would send the old values. */}
            {!readOnly && canEdit && (
              <Button type="button" disabled={resource.fetchStatus !== "idle"} onClick={() => setEditing(true)}>
                {t("edit")}
              </Button>
            )}
          </div>
          <TicketProperties
            ticket={ticket}
            type={type}
            fields={template.fields}
            activity={
              <TicketActivity
                ticketId={ticket.id}
                fields={template.fields}
                discussions={discussions}
                onDiscussionsChange={setDiscussions}
              />
            }
          />
        </>
      )}
    </section>
  );
}

function TicketEditor({
  ticket,
  type,
  fields,
  onCancel,
  onSaved,
}: {
  ticket: Ticket;
  type: TicketType | undefined;
  fields: TemplateField[];
  onCancel: () => void;
  onSaved: () => void;
}) {
  const t = useTranslations("tickets.detail");
  const readOnly = useReadOnlyWork();
  const errorText = useErrorText();
  const label = useLabel();
  const mutation = useUpdateTicket(ticket.id);
  const access = useTicketFields(ticketFieldFamilies.edit);
  const shown = access.shown(fields);
  const blocked = access.blocked(fields, ticket.customFields);
  const read = (values: TicketValues) => readTicketPatch(values, shown, ticket, label);

  const [defaultValues] = useState<TicketValues>(() => ({
    title: ticket.title,
    status: ticket.status,
    fields: initialFieldValues(fields, ticket.customFields),
  }));

  const form = useForm({
    defaultValues,
    validators: { onSubmit: ({ value }) => readingProblem(() => read(value)) },
    onSubmitInvalid: () => mutation.reset(),
    onSubmit: async ({ value }) => {
      const patch = read(value);
      if (Object.keys(patch).length === 0) {
        onCancel();

        return;
      }

      // The mutation keeps the error, and the form keeps its values.
      await mutation.mutateAsync(patch, { onSuccess: onSaved }).catch(() => {});
    },
  });

  const problem = useSelector(form.store, (state) => state.errorMap.onSubmit);
  const saving = mutation.isPending;

  const failure =
    problem ??
    (mutation.isError && !isExpiredSession(mutation.error)
      ? (errorText(mutation.error) ?? t("updateFailed"))
      : undefined);

  const timeZone = useFormTimeZone(hasDateTime(shown));
  const hasDescription = shown.some((field) => isMarkdownDescription(field));

  useWarnBeforeLeaving(() => {
    try {
      return Object.keys(read(form.state.values)).length > 0;
    } catch {
      // Stored values always read back, so a value that cannot be read was edited.
      return true;
    }
  });

  const fieldInputs = (markdown: boolean) => (
    <form.Field name="fields">
      {(field) => (
        <TicketFieldInputs
          fields={shown}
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
      <Form form={form} className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">{t("edit")}</h1>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" onClick={onCancel} disabled={saving}>
              {t("cancel")}
            </Button>
            <Button type="submit" disabled={saving || readOnly || blocked || access.loading(fields)}>
              {saving ? t("saving") : t("save")}
            </Button>
          </div>
        </div>
        {blocked && (
          <Alert>
            <AlertTitle>{t("hiddenRequired")}</AlertTitle>
          </Alert>
        )}
        {failure && (
          <Alert variant="destructive">
            <AlertTitle>{t("updateFailed")}</AlertTitle>
            <AlertDescription>{failure}</AlertDescription>
          </Alert>
        )}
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
                <p className="text-sm font-medium">{t("ticketType")}</p>
                <TicketTypeBadge type={type} surface="card" />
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
      </Form>
    </FormTimeZoneContext>
  );
}
