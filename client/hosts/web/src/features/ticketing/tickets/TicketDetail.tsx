"use client";

import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Badge } from "@taskmigo/ui/Badge";
import { Button } from "@taskmigo/ui/Button";
import { FormInput } from "@taskmigo/ui/Form";
import { Label } from "@taskmigo/ui/Label";
import { MarkdownContent } from "@taskmigo/ui/Markdown";
import { useTranslations } from "next-intl";
import { useState, type FormEvent, type ReactNode } from "react";
import { useSDK } from "@taskmigo/sdk-react";
import { useQuery } from "@tanstack/react-query";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { useSessionRecovery } from "#/internal/runtime/session/session-recovery.ts";
import { isMarkdownDescription, type Ticket, type TicketType } from "#/features/ticketing/model.ts";
import { useZonedTimestamp } from "#/internal/runtime/timezone/UseTimezone.tsx";
import { TicketHistory } from "./TicketHistory";
import { TicketFieldInputs } from "./TicketFieldInputs";
import { readTicketPatch, type TemplateField } from "./ticket-form-values";
import { TicketTypeBadge } from "#/features/ticketing/ticket-types/TicketTypeBadge.tsx";
import { propertyGrid, TicketWorkspace } from "./TicketWorkspace";

function TicketFieldValue({ value, markdown }: { value: unknown; markdown: boolean }) {
  if (value === undefined || value === null) {
    return "—";
  }
  if (markdown && typeof value === "string") {
    return <MarkdownContent value={value} />;
  }

  return String(value);
}

function TicketProperties({
  ticket,
  type,
  fields,
}: {
  ticket: Ticket;
  type: TicketType | undefined;
  fields: TemplateField[];
}) {
  const t = useTranslations("tickets.detail");
  const description = fields.find((field) => isMarkdownDescription(field));

  const timestamp = useZonedTimestamp(
    fields
      .filter((field) => field.dataType === "DATETIME")
      .map((field) => {
        const value = ticket.customFields?.[field.key];

        return typeof value === "string" ? value : undefined;
      }),
  );

  return (
    <TicketWorkspace
      history={<TicketHistory ticketId={ticket.id} fields={fields} />}
      description={
        description && (
          <div className="space-y-3">
            <h2 className="font-semibold">{description.label}</h2>
            <div className="break-words">
              <TicketFieldValue value={ticket.customFields?.[description.key]} markdown />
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
          {fields
            .filter((field) => !isMarkdownDescription(field))
            .map((field) => (
              <div key={field.key} className="min-w-0">
                <dt className="text-sm break-words text-muted-foreground">{field.label}</dt>
                <dd className="mt-1 break-words">
                  {field.dataType === "DATETIME" && typeof ticket.customFields?.[field.key] === "string" ? (
                    timestamp(String(ticket.customFields[field.key]))
                  ) : (
                    <TicketFieldValue value={ticket.customFields?.[field.key]} markdown={false} />
                  )}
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
  const sdk = useSDK();

  const resource = useQuery({
    queryKey: ["tickets", id],
    gcTime: 0,
    queryFn: async ({ signal }) => unwrapSdkResult(await sdk.tickets.get({ id }, { signal })),
  });

  const [editing, setEditing] = useState(false);

  const typesResource = useQuery({
    queryKey: ["ticketTypes"],
    gcTime: 0,
    queryFn: async ({ signal }) => unwrapSdkResult(await sdk.ticketTypes.list({ signal })),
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
          <AlertTitle>{t("loadFailed")}</AlertTitle>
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
      {editing ? (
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
            <Button type="button" onClick={() => setEditing(true)}>
              {t("edit")}
            </Button>
          </div>
          <TicketProperties ticket={ticket} type={type} fields={template.fields} />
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
  const sdk = useSDK();
  const recoverSession = useSessionRecovery();
  const [failure, setFailure] = useState<string>();
  const [saving, setSaving] = useState(false);
  const hasDescription = fields.some((field) => isMarkdownDescription(field));

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) {
      return;
    }
    const form = new FormData(event.currentTarget);
    setFailure(undefined);
    try {
      const patch = readTicketPatch(form, fields, ticket);
      if (Object.keys(patch).length === 0) {
        onCancel();

        return;
      }
      setSaving(true);

      unwrapSdkResult(await sdk.tickets.update({ id: ticket.id, patch }));

      onSaved();
    } catch (error) {
      if (!recoverSession(error)) {
        setFailure(error instanceof Error ? error.message : t("updateFailed"));
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="space-y-4" onSubmit={submit}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">{t("edit")}</h1>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" onClick={onCancel} disabled={saving}>
            {t("cancel")}
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? t("saving") : t("save")}
          </Button>
        </div>
      </div>
      {failure && (
        <Alert variant="destructive">
          <AlertTitle>{t("updateFailed")}</AlertTitle>
          <AlertDescription>{failure}</AlertDescription>
        </Alert>
      )}
      <div className="space-y-2">
        <Label htmlFor="work-title">{t("titleLabel")}</Label>
        <FormInput id="work-title" name="title" defaultValue={ticket.title} required disabled={saving} />
      </div>
      <TicketWorkspace
        editableDescription
        description={
          hasDescription && (
            <TicketFieldInputs fields={fields} values={ticket.customFields} markdown disabled={saving} />
          )
        }
        properties={
          <div className={propertyGrid(hasDescription)}>
            <div className="min-w-0 space-y-2">
              <p className="text-sm font-medium">{t("ticketType")}</p>
              <TicketTypeBadge type={type} surface="card" />
            </div>
            <div className="min-w-0 space-y-2">
              <Label htmlFor="work-status">{t("status")}</Label>
              <FormInput id="work-status" name="status" defaultValue={ticket.status} required disabled={saving} />
            </div>
            <TicketFieldInputs fields={fields} values={ticket.customFields} disabled={saving} />
          </div>
        }
      />
    </form>
  );
}
