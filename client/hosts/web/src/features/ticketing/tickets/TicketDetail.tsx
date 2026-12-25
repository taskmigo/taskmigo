"use client";

import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Badge } from "@taskmigo/ui/Badge";
import { Button } from "@taskmigo/ui/Button";
import { FormInput } from "@taskmigo/ui/Form";
import { Label } from "@taskmigo/ui/Label";
import { MarkdownContent } from "@taskmigo/ui/Markdown";
import { useTranslations } from "next-intl";
import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { useSDK } from "@taskmigo/sdk-react";
import { useQuery } from "@tanstack/react-query";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { useSessionRecovery } from "#/internal/runtime/session/session-recovery.ts";
import { Instant } from "#/features/account/time-zone/Instant.tsx";
import { useLabel } from "#/features/ticketing/labels/use-label.ts";
import { isMarkdownDescription, type Ticket, type TicketType } from "#/features/ticketing/model.ts";
import { hasDrafts, initialDiscussions } from "../discussions/discussion-state";
import { TicketActivity } from "./TicketActivity";
import { TicketFieldInputs } from "./TicketFieldInputs";
import { optionText, readTicketPatch, selectedKeys, type TemplateField } from "./ticket-form-values";
import { TicketTypeBadge } from "#/features/ticketing/ticket-types/TicketTypeBadge.tsx";
import { propertyGrid, TicketWorkspace } from "./TicketWorkspace";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
import { useWarnBeforeLeaving } from "#/internal/runtime/unsaved-changes/unsaved-changes-context.ts";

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
  const description = fields.find((field) => isMarkdownDescription(field));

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
          {fields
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
  const sdk = useSDK();
  const errorText = useErrorText();

  const resource = useQuery({
    queryKey: ["tickets", id],
    gcTime: 0,
    queryFn: async ({ signal }) => unwrapSdkResult(await sdk.tickets.get({ id }, { signal })),
  });

  const [editing, setEditing] = useState(false);
  // Kept here, so that editing the Ticket in between does not lose an unsent comment.
  const [discussions, setDiscussions] = useState(initialDiscussions);
  useWarnBeforeLeaving(() => hasDrafts(discussions));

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
  const sdk = useSDK();
  const recoverSession = useSessionRecovery();
  const errorText = useErrorText();
  const label = useLabel();
  const [failure, setFailure] = useState<string>();
  const [saving, setSaving] = useState(false);
  const hasDescription = fields.some((field) => isMarkdownDescription(field));
  const editor = useRef<HTMLFormElement>(null);

  useWarnBeforeLeaving(() => {
    if (!editor.current) {
      return false;
    }
    try {
      return Object.keys(readTicketPatch(new FormData(editor.current), fields, ticket, label)).length > 0;
    } catch {
      // Stored values always read back, so a value that cannot be read was edited.
      return true;
    }
  });

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) {
      return;
    }
    const form = new FormData(event.currentTarget);
    setFailure(undefined);
    try {
      const patch = readTicketPatch(form, fields, ticket, label);
      if (Object.keys(patch).length === 0) {
        onCancel();

        return;
      }
      setSaving(true);

      unwrapSdkResult(await sdk.tickets.update({ id: ticket.id, patch }));

      onSaved();
    } catch (error) {
      if (!recoverSession(error)) {
        setFailure(errorText(error) ?? t("updateFailed"));
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <form ref={editor} className="space-y-4" onSubmit={submit}>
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
