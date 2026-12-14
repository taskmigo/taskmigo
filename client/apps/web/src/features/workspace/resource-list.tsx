"use client";

import {
  Alert,
  AlertDescription,
  AlertTitle,
  Badge,
  Button,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@taskmigo/ui";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { z } from "zod";
import { ticketFieldPath, ticketTypePath } from "#/routes.ts";
import { ticketType, type ApiEnvelope } from "./api";
import { TicketTypeBadge } from "./ticket-type-appearance";
import { useResource } from "./use-resource";

const records = z.array(z.record(z.string(), z.unknown()));
const configuration = z.object({ retention: z.object({ user: z.string() }) });

export interface ResourceDefinition {
  title: string;
  description: string;
  endpoint: string;
  columns: readonly { key: string; label: string }[];
  paginated?: boolean;
  detailPath?: (id: string) => string;
}

export const resources = {
  people: {
    title: "People",
    description: "People in your workspace.",
    endpoint: "users",
    paginated: true,
    columns: [
      { key: "displayName", label: "Name" },
      { key: "username", label: "Username" },
      { key: "status", label: "Status" },
    ],
  },
  groups: {
    title: "Groups",
    description: "How people are organized.",
    endpoint: "groups",
    paginated: true,
    columns: [
      { key: "displayName", label: "Name" },
      { key: "code", label: "Code" },
      { key: "description", label: "Description" },
    ],
  },
  types: {
    title: "Ticket types",
    description: "The types of work and their active templates.",
    endpoint: "ticket-types",
    detailPath: ticketTypePath,
    columns: [
      { key: "name", label: "Name" },
      { key: "key", label: "Key" },
      { key: "status", label: "Status" },
    ],
  },
  fields: {
    title: "Ticket fields",
    description: "Shared field definitions available to templates.",
    endpoint: "ticket-fields",
    detailPath: ticketFieldPath,
    columns: [
      { key: "label", label: "Name" },
      { key: "key", label: "Key" },
      { key: "dataType", label: "Data type" },
      { key: "status", label: "Status" },
    ],
  },
  roles: {
    title: "Roles",
    description: "Access roles in this workspace.",
    endpoint: "roles",
    paginated: true,
    columns: [
      { key: "displayName", label: "Name" },
      { key: "code", label: "Code" },
      { key: "description", label: "Description" },
    ],
  },
  audit: {
    title: "Audit history",
    description: "Review changes to user identities.",
    endpoint: "audit/user/logs",
    paginated: true,
    columns: [
      { key: "occurredAt", label: "When" },
      { key: "entityId", label: "User" },
      { key: "operation", label: "Action" },
    ],
  },
  access: {
    title: "Access rules",
    description: "Authorization statements defined for this workspace.",
    endpoint: "statements",
    paginated: true,
    columns: [
      { key: "code", label: "Rule" },
      { key: "description", label: "Description" },
      { key: "effect", label: "Effect" },
      { key: "scope", label: "Scope" },
    ],
  },
} satisfies Record<string, ResourceDefinition>;

function display(value: unknown) {
  if (typeof value === "string" || typeof value === "number") {
    return String(value);
  }
  if (typeof value === "boolean") {
    return value ? "Yes" : "No";
  }

  return "—";
}

function ResourceValue({
  row,
  column,
  definition,
}: {
  row: Record<string, unknown>;
  column: ResourceDefinition["columns"][number];
  definition: ResourceDefinition;
}) {
  const value = display(row[column.key]);
  if (definition.detailPath && (column.key === "name" || column.key === "label") && typeof row["id"] === "string") {
    const type = definition.endpoint === "ticket-types" ? ticketType.safeParse(row) : undefined;

    return (
      <Link className="text-primary hover:underline" href={definition.detailPath(row["id"])}>
        {type?.success ? <TicketTypeBadge type={type.data} /> : value}
      </Link>
    );
  }
  if (column.key === "status" || column.key === "effect") {
    return <Badge variant="secondary">{value}</Badge>;
  }

  return value;
}

interface ResourceListProps {
  definition: ResourceDefinition;
  headingLevel?: "h1" | "h2";
  action?: ReactNode;
}

export function ResourceList({ definition, ...props }: ResourceListProps) {
  const [page, setPage] = useState(1);
  const resource = useResource(definition.endpoint + (definition.paginated ? "?page=" + page + "&pageSize=20" : ""));

  return (
    <ResourceListView
      {...props}
      definition={definition}
      current={resource.current}
      retry={resource.retry}
      pageControl={{ page, setPage }}
    />
  );
}

export function ResourceListView({
  definition,
  headingLevel: Heading = "h1",
  action,
  current,
  retry,
  pageControl,
}: ResourceListProps & {
  current?: { value: ApiEnvelope } | { error: string } | undefined;
  retry: () => void;
  pageControl?: { page: number; setPage: (update: (page: number) => number) => void };
}) {
  const parsed =
    current && "value" in current ? records.safeParse(current.value.data) : undefined;

  const rows = parsed?.success ? parsed.data : [];

  const pagination =
    current && "value" in current ? current.value.meta.pagination?.offset : undefined;

  let error = parsed && !parsed.success ? "Unexpected server response." : undefined;
  if (current && "error" in current) {
    error = current.error;
  }

  return (
    <section className="space-y-6">
      <div className={action ? "flex flex-wrap items-start justify-between gap-3" : "space-y-2"}>
        <div className="space-y-2">
          <Heading className={Heading === "h1" ? "text-2xl font-semibold tracking-tight" : "font-semibold"}>
            {definition.title}
          </Heading>
          <p className="text-sm text-muted-foreground">{definition.description}</p>
        </div>
        {action}
      </div>
      {error && (
        <Alert variant="destructive">
          <AlertTitle>Unable to load resource</AlertTitle>
          <AlertDescription>
            {error}
            <Button variant="outline" onClick={retry}>
              Try again
            </Button>
          </AlertDescription>
        </Alert>
      )}
      {!error && !current && (
        <p role="status" className="rounded-lg border p-6 text-muted-foreground">
          Loading…
        </p>
      )}
      {!error && current && rows.length === 0 && (
        <p className="rounded-lg border p-12 text-center text-muted-foreground">Nothing to show yet.</p>
      )}
      {!error && current && rows.length > 0 && (
        <div className="rounded-lg border">
          <div className="hidden md:block">
            <Table>
              <TableHeader className="bg-card">
                <TableRow>
                  {definition.columns.map((column) => (
                    <TableHead key={column.key}>{column.label}</TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row, index) => (
                  <TableRow key={display(row["id"]) + ":" + index} className="h-14">
                    {definition.columns.map((column) => (
                      <TableCell key={column.key} className="whitespace-normal [overflow-wrap:anywhere]">
                        <ResourceValue row={row} column={column} definition={definition} />
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <div className="divide-y md:hidden">
            {rows.map((row, index) => (
              <dl key={display(row["id"]) + ":" + index} className="space-y-2 p-4">
                {definition.columns.map((column) => (
                  <div key={column.key} className="flex justify-between gap-3 text-sm">
                    <dt className="text-muted-foreground">{column.label}</dt>
                    <dd className="min-w-0 text-right [overflow-wrap:anywhere]">
                      <ResourceValue row={row} column={column} definition={definition} />
                    </dd>
                  </div>
                ))}
              </dl>
            ))}
          </div>
          {pagination && pageControl && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t p-4 text-sm">
              <span>{pagination.totalItems} results</span>
              <div className="flex gap-2">
                <Button variant="outline" disabled={pageControl.page <= 1} onClick={() => pageControl.setPage((value) => value - 1)}>
                  Previous
                </Button>
                <Button
                  variant="outline"
                  disabled={pageControl.page >= pagination.totalPages}
                  onClick={() => pageControl.setPage((value) => value + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

export function ConfigurationView() {
  const resource = useResource("configuration");

  const data =
    resource.current && "value" in resource.current ? configuration.safeParse(resource.current.value.data) : undefined;

  return (
    <section className="max-w-3xl space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">Configuration</h1>
      {data?.success && (
        <div className="rounded-lg border p-5">
          <h2 className="font-medium">User retention</h2>
          <p className="mt-2 text-sm text-muted-foreground">{data.data.retention.user}</p>
        </div>
      )}
      {!data?.success && resource.current && (
        <Alert variant="destructive">
          <AlertTitle>Unable to load configuration</AlertTitle>
          <AlertDescription>
            <Button variant="outline" onClick={resource.retry}>
              Try again
            </Button>
          </AlertDescription>
        </Alert>
      )}
      {!resource.current && <p role="status">Loading…</p>}
    </section>
  );
}
