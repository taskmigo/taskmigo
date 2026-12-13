"use client";

import {
  Alert,
  AlertDescription,
  AlertTitle,
  Badge,
  Button,
  FormInput,
  Label,
  formLinkVariants,
  MarkdownContent,
} from "@taskmigo/ui";
import Link from "next/link";
import { useState, type FormEvent, type ReactNode } from "react";
import { z } from "zod";
import { routes } from "#/routes.ts";
import {
  isMarkdownDescription,
  requestWorkspace,
  templateField,
  ticket as ticketSchema,
  ticketType,
  type Ticket,
  type TicketType,
} from "./api";
import { TicketFieldInputs } from "./ticket-field-inputs";
import { readTicketPatch, type TemplateField } from "./ticket-form-values";
import { TicketTypeBadge } from "./ticket-type-appearance";
import { useResource } from "./use-resource";

const detail = z
  .object({
    ticket: ticketSchema.extend({ templateVersionId: z.string() }),
    template: z.object({ id: z.string(), fields: z.array(templateField) }),
  })
  .refine(({ ticket, template }) => ticket.templateVersionId === template.id);

function TicketFieldValue({ value, markdown }: { value: unknown; markdown: boolean }) {
  if (value === undefined || value === null) {
    return "—";
  }
  if (markdown && typeof value === "string") {
    return <MarkdownContent value={value} />;
  }

  return String(value);
}

function TicketWorkspace({
  description,
  properties,
  editableDescription = false,
}: {
  description: ReactNode;
  properties: ReactNode;
  editableDescription?: boolean;
}) {
  const panel = "min-w-0 rounded-lg border bg-card p-4 text-card-foreground sm:p-5";

  return (
    <div className={description ? "grid gap-6 xl:grid-cols-3" : "space-y-6"}>
      <section
        aria-label="Ticket properties"
        className={
          description
            ? panel +
              " xl:sticky xl:top-20 xl:col-start-3 xl:row-start-1 xl:max-h-[calc(100dvh-6.5rem)] xl:self-start xl:overflow-y-auto"
            : panel
        }
      >
        <h2 className="mb-4 font-semibold">Properties</h2>
        {properties}
      </section>
      {description && (
        <section
          aria-label="Ticket description"
          className={(editableDescription ? "min-w-0" : panel) + " xl:col-span-2 xl:col-start-1 xl:row-start-1"}
        >
          {description}
        </section>
      )}
    </div>
  );
}

function propertyGrid(hasDescription: boolean) {
  return hasDescription ? "grid gap-4 sm:grid-cols-2 xl:grid-cols-1" : "grid gap-4 sm:grid-cols-2 xl:grid-cols-3";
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
  const description = fields.find((field) => isMarkdownDescription(field));

  return (
    <TicketWorkspace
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
            <dt className="text-sm text-muted-foreground">Ticket type</dt>
            <dd className="mt-1">
              <TicketTypeBadge type={type} surface="card" />
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="text-sm text-muted-foreground">Status</dt>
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
                  <TicketFieldValue value={ticket.customFields?.[field.key]} markdown={false} />
                </dd>
              </div>
            ))}
        </dl>
      }
    />
  );
}

export function TicketDetail({ id }: { id: string }) {
  const resource = useResource("tickets/" + encodeURIComponent(id));
  const [editing, setEditing] = useState(false);
  const typesResource = useResource("ticket-types");

  const types =
    typesResource.current && "value" in typesResource.current
      ? z.array(ticketType).safeParse(typesResource.current.value.data)
      : undefined;

  const data =
    resource.current && "value" in resource.current ? detail.safeParse(resource.current.value.data) : undefined;

  if (!resource.current) {
    return <p role="status">Loading ticket…</p>;
  }
  if (!data?.success) {
    return (
      <Alert variant="destructive">
        <AlertTitle>Unable to load ticket</AlertTitle>
        <AlertDescription>
          <Button variant="outline" onClick={resource.retry}>
            Try again
          </Button>
        </AlertDescription>
      </Alert>
    );
  }
  const { ticket, template } = data.data;
  const type = types?.success ? types.data.find((item) => item.id === ticket.ticketTypeId) : undefined;

  return (
    <section aria-label="Ticket workspace" className="min-w-0 space-y-6">
      <Link href={routes.tickets} className={formLinkVariants("ghost")}>
        ← Tickets
      </Link>
      {editing ? (
        <TicketEditor
          key={ticket.id}
          ticket={ticket}
          type={type}
          fields={template.fields}
          onCancel={() => setEditing(false)}
          onSaved={() => {
            setEditing(false);
            resource.retry();
          }}
        />
      ) : (
        <>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <h1 className="min-w-0 flex-1 text-2xl font-semibold tracking-tight break-words">{ticket.title}</h1>
            <Button type="button" onClick={() => setEditing(true)}>
              Edit ticket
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

      await requestWorkspace("tickets/" + encodeURIComponent(ticket.id), {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });

      onSaved();
    } catch (error) {
      setFailure(error instanceof Error ? error.message : "Unable to update ticket.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="space-y-4" onSubmit={submit}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Edit ticket</h1>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" onClick={onCancel} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? "Saving…" : "Save changes"}
          </Button>
        </div>
      </div>
      {failure && (
        <Alert variant="destructive">
          <AlertTitle>Unable to update ticket</AlertTitle>
          <AlertDescription>{failure}</AlertDescription>
        </Alert>
      )}
      <div className="space-y-2">
        <Label htmlFor="work-title">Title</Label>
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
              <p className="text-sm font-medium">Ticket type</p>
              <TicketTypeBadge type={type} surface="card" />
            </div>
            <div className="min-w-0 space-y-2">
              <Label htmlFor="work-status">Status</Label>
              <FormInput id="work-status" name="status" defaultValue={ticket.status} required disabled={saving} />
            </div>
            <TicketFieldInputs fields={fields} values={ticket.customFields} disabled={saving} />
          </div>
        }
      />
    </form>
  );
}
