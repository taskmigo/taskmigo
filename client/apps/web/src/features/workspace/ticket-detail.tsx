"use client";

import { Alert, AlertDescription, AlertTitle, Badge, FormButton, formLinkVariants } from "@taskmigo/ui";
import Link from "next/link";
import { z } from "zod";
import { routes } from "@/routes";
import { templateField, ticket as ticketSchema } from "./api";
import { useResource } from "./use-resource";

const detail = z.object({ ticket: ticketSchema, template: z.object({ fields: z.array(templateField) }) });

export function TicketDetail({ id }: { id: string }) {
  const resource = useResource("tickets/" + encodeURIComponent(id));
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
      <Badge variant="secondary">{ticket.status}</Badge>
      <div className="rounded-lg border p-5">
        <h2 className="mb-4 font-semibold">Details</h2>
        <dl className="grid gap-4 sm:grid-cols-2">
          {template.fields.map((field) => (
            <div key={field.key}>
              <dt className="text-sm text-muted-foreground">{field.label}</dt>
              <dd className="mt-1 break-words">
                {ticket.customFields?.[field.key] === undefined || ticket.customFields[field.key] === null
                  ? "—"
                  : String(ticket.customFields[field.key])}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
