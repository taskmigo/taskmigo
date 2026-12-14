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
import { type ApiEnvelope } from "#/internal/shared/resources/workspace-api.ts";
import { useResource } from "#/internal/shared/resources/use-resource.ts";

const records = z.array(z.record(z.string(), z.unknown()));

export interface ResourceDefinition {
  title: string;
  description: string;
  endpoint: string;
  columns: readonly { key: string; label: string; presentation?: "link" | "badge" }[];
  paginated?: boolean;
  detailPath?: (id: string) => string;
  renderLinkLabel?: (row: Record<string, unknown>, fallback: string) => ReactNode;
}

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
  if (definition.detailPath && column.presentation === "link" && typeof row["id"] === "string") {
    return (
      <Link className="text-primary hover:underline" href={definition.detailPath(row["id"])}>
        {definition.renderLinkLabel ? definition.renderLinkLabel(row, value) : value}
      </Link>
    );
  }
  if (column.presentation === "badge") {
    return <Badge variant="secondary">{value}</Badge>;
  }

  return value;
}

interface ResourceListProperties {
  definition: ResourceDefinition;
  headingLevel?: "h1" | "h2";
  action?: ReactNode;
}

export function ResourceList({ definition, ...properties }: ResourceListProperties) {
  const [page, setPage] = useState(1);
  const resource = useResource(definition.endpoint + (definition.paginated ? "?page=" + page + "&pageSize=20" : ""));

  return (
    <ResourceListView
      {...properties}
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
}: ResourceListProperties & {
  current?: { value: ApiEnvelope } | { error: string } | undefined;
  retry: () => void;
  pageControl?: { page: number; setPage: (update: (page: number) => number) => void };
}) {
  const parsed = current && "value" in current ? records.safeParse(current.value.data) : undefined;

  const rows = parsed?.success ? parsed.data : [];

  const pagination = current && "value" in current ? current.value.meta.pagination?.offset : undefined;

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
                <Button
                  variant="outline"
                  disabled={pageControl.page <= 1}
                  onClick={() => pageControl.setPage((value) => value - 1)}
                >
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
