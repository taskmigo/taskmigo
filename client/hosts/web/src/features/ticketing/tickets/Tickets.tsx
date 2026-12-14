"use client";

import {
  Alert,
  AlertDescription,
  AlertTitle,
  Badge,
  Button,
  formLinkVariants,
  linkButtonVariants,
  FormInput,
  FormSelectTrigger,
  Select,
  SelectContent,
  SelectItem,
  SelectValue,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@taskmigo/ui";
import { ChevronLeft, ChevronRight, ClipboardList, Plus, Search } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { z } from "zod";
import { routes, ticketPath } from "#/routes.ts";
import { ticket, ticketType } from "#/features/ticketing/model.ts";
import { TicketTypeBadge } from "#/features/ticketing/ticket-types/TicketTypeBadge.tsx";
import { useResource } from "#/internal/shared/resources/use-resource.ts";

const pageSize = 20;

const sortOptions = [
  { value: "-updatedAt", label: "Updated: newest" },
  { value: "updatedAt", label: "Updated: oldest" },
  { value: "title", label: "Title: A–Z" },
];

const date = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" });

export function Tickets() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [typeId, setTypeId] = useState("all");
  const [sort, setSort] = useState("-updatedAt");
  const [page, setPage] = useState(1);
  const typesResource = useResource("ticket-types");

  const filters = [
    search.trim() ? `contains(object.title, ${JSON.stringify(search.trim())})` : "",
    status.trim() ? `object.status == ${JSON.stringify(status.trim())}` : "",
  ].filter(Boolean);

  const query = new URLSearchParams({ page: String(page), pageSize: String(pageSize), sortBy: sort });
  if (typeId !== "all") {
    query.set("ticketTypeId", typeId);
  }
  if (filters.length > 0) {
    query.set("filterBy", filters.join(" && "));
  }
  const resource = useResource("tickets?" + query);

  const typeData =
    typesResource.current && "value" in typesResource.current
      ? z.array(ticketType).safeParse(typesResource.current.value.data)
      : undefined;

  const types = typeData?.success ? typeData.data : [];

  const typeOptions = [
    { value: "all", label: "All types" },
    ...types.map((type) => ({ value: type.id, label: type.name })),
  ];

  const rows =
    resource.current && "value" in resource.current
      ? z.array(ticket).safeParse(resource.current.value.data)
      : undefined;

  const items = rows?.success ? rows.data : [];

  const pagination =
    resource.current && "value" in resource.current ? resource.current.value.meta.pagination?.offset : undefined;

  let error = rows && !rows.success ? "The server returned an unexpected ticket response." : undefined;
  if (resource.current && "error" in resource.current) {
    error = resource.current.error;
  }
  const findType = (id: string) => types.find((type) => type.id === id);

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Tickets</h1>
        {types.some((type) => type.status === "ACTIVE" && type.currentTemplate) && (
          <Link href={routes.newTicket} className={formLinkVariants()}>
            <Plus />
            Create ticket
          </Link>
        )}
      </div>
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-5">
          <div className="relative col-span-2 min-w-0">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <FormInput
              className="pl-9"
              aria-label="Search by title"
              placeholder="Search by title..."
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
            />
          </div>
          <Select
            items={typeOptions}
            value={typeId}
            onValueChange={(value) => {
              if (value !== null) {
                setTypeId(value);
                setPage(1);
              }
            }}
          >
            <FormSelectTrigger
              aria-label="Ticket type"
              className="bg-background dark:bg-background dark:hover:bg-background"
            >
              <SelectValue>{typeId === "all" ? "All types" : <TicketTypeBadge type={findType(typeId)} />}</SelectValue>
            </FormSelectTrigger>
            <SelectContent>
              {typeOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.value === "all" ? (
                    option.label
                  ) : (
                    <TicketTypeBadge type={findType(option.value)} surface="popover" />
                  )}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FormInput
            aria-label="Filter status"
            placeholder="Status"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(1);
            }}
          />
          <Select
            items={sortOptions}
            value={sort}
            onValueChange={(value) => {
              if (value !== null) {
                setSort(value);
                setPage(1);
              }
            }}
          >
            <FormSelectTrigger aria-label="Sort tickets" className="col-span-2 lg:col-span-1">
              <SelectValue />
            </FormSelectTrigger>
            <SelectContent>
              {sortOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {error && (
          <Alert variant="destructive">
            <AlertTitle>Unable to load tickets</AlertTitle>
            <AlertDescription>
              {error}
              <Button variant="outline" className="mt-3" onClick={resource.retry}>
                Try again
              </Button>
            </AlertDescription>
          </Alert>
        )}
        {!error && !resource.current && (
          <div role="status" className="rounded-lg border p-12 text-center text-sm text-muted-foreground">
            Loading tickets…
          </div>
        )}
        {!error && resource.current && items.length === 0 && (
          <div className="flex min-h-72 flex-col items-center justify-center gap-3 rounded-lg border p-8 text-center">
            <ClipboardList className="size-9 text-muted-foreground" />
            <h2 className="font-semibold">No tickets found</h2>
            <p className="max-w-sm text-sm text-muted-foreground">
              Try changing your filters or create a ticket to get started.
            </p>
            <Button
              variant="outline"
              onClick={() => {
                setSearch("");
                setStatus("");
                setTypeId("all");
                setPage(1);
              }}
            >
              Clear filters
            </Button>
          </div>
        )}
        {!error && resource.current && items.length > 0 && (
          <div className="overflow-hidden rounded-lg border">
            <div className="hidden lg:block">
              <Table>
                <TableHeader className="bg-card">
                  <TableRow>
                    <TableHead className="pl-4">Title</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Updated</TableHead>
                    <TableHead>
                      <span className="sr-only">Open</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((item) => (
                    <TableRow key={item.id} className="h-11">
                      <TableCell className="max-w-sm whitespace-normal pl-4 font-medium">
                        <Link className="flex items-center gap-3 hover:text-primary" href={ticketPath(item.id)}>
                          <ClipboardList className="size-4 shrink-0 text-muted-foreground" />
                          {item.title}
                        </Link>
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary" className="rounded-md">
                          {item.status}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <TicketTypeBadge type={findType(item.ticketTypeId)} />
                      </TableCell>
                      <TableCell className="text-muted-foreground">{date.format(new Date(item.updatedAt))}</TableCell>
                      <TableCell>
                        <Link
                          href={ticketPath(item.id)}
                          aria-label={"Open " + item.title}
                          className={linkButtonVariants("ghost", undefined, "md", true)}
                        >
                          <ChevronRight />
                        </Link>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <ul className="divide-y lg:hidden">
              {items.map((item) => (
                <li key={item.id}>
                  <Link href={ticketPath(item.id)} className="flex min-h-14 items-center gap-3 px-4 py-2">
                    <ClipboardList className="size-5 shrink-0 text-muted-foreground" />
                    <div className="min-w-0 flex-1 space-y-2">
                      <p className="font-medium">{item.title}</p>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        <Badge variant="secondary" className="rounded-md">
                          {item.status}
                        </Badge>
                        <TicketTypeBadge type={findType(item.ticketTypeId)} />
                        {date.format(new Date(item.updatedAt))}
                      </div>
                    </div>
                    <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                  </Link>
                </li>
              ))}
            </ul>
            {pagination && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t px-4 py-2 text-sm text-muted-foreground">
                <span>
                  Showing {(pagination.currentPage - 1) * pagination.pageSize + 1}–
                  {(pagination.currentPage - 1) * pagination.pageSize + items.length} of {pagination.totalItems} tickets
                </span>
                <div className="flex gap-2">
                  <Button variant="outline" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>
                    <ChevronLeft />
                    Previous
                  </Button>
                  <Button
                    variant="outline"
                    disabled={page >= pagination.totalPages}
                    onClick={() => setPage((value) => value + 1)}
                  >
                    Next
                    <ChevronRight />
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
