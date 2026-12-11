"use client";

import {
  Alert,
  AlertDescription,
  AlertTitle,
  Badge,
  FormButton,
  formLinkVariants,
  MarkdownContent,
} from "@taskmigo/ui";
import Link from "next/link";
import { z } from "zod";
import { routes } from "#/routes.ts";
import { isMarkdownDescription, templateField, ticket as ticketSchema, ticketType } from "./api";
import { TicketTypeBadge } from "./ticket-type-appearance";
import { useResource } from "./use-resource";

const detail = z.object({ ticket: ticketSchema, template: z.object({ fields: z.array(templateField) }) });

function TicketFieldValue({ value, markdown }: { value: unknown; markdown: boolean }) {
  if (value === undefined || value === null) {
    return "—";
  }
  if (markdown && typeof value === "string") {
    return <MarkdownContent value={value} />;
  }
  return String(value);
}

export function TicketDetail({ id }: { id: string }) {
  const resource = useResource("tickets/" + encodeURIComponent(id));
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
          <FormButton variant="outline" onClick={resource.retry}>
            Try again
          </FormButton>
        </AlertDescription>
      </Alert>
    );
  }
  const { ticket, template } = data.data;
  return (
    <section className="max-w-4xl space-y-6">
      <Link href={routes.tickets} className={formLinkVariants("ghost")}>
        ← Tickets
      </Link>
      <h1 className="text-2xl font-semibold tracking-tight">{ticket.title}</h1>
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="secondary">{ticket.status}</Badge>
        <TicketTypeBadge
          type={types?.success ? types.data.find((type) => type.id === ticket.ticketTypeId) : undefined}
        />
      </div>
      <div className="rounded-lg border p-5">
        <h2 className="mb-4 font-semibold">Details</h2>
        <dl className="grid gap-4 sm:grid-cols-2">
          {template.fields.map((field) => (
            <div key={field.key} className={isMarkdownDescription(field) ? "sm:col-span-2" : undefined}>
              <dt className="text-sm text-muted-foreground">{field.label}</dt>
              <dd className="mt-1 break-words">
                <TicketFieldValue value={ticket.customFields?.[field.key]} markdown={isMarkdownDescription(field)} />
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
