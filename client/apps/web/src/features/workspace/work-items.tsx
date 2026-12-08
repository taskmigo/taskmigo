"use client";

import {
  Alert,
  AlertDescription,
  AlertTitle,
  Badge,
  Button,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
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
import { routes, workItemPath } from "@/routes";
import { workItem, workType } from "./api";
import { useResource } from "./use-resource";

const pageSize = 20;
const date = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" });

export function WorkItems() {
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
      ? z.array(workType).safeParse(typesResource.current.value.data)
      : undefined;
  const types = typeData?.success ? typeData.data : [];
  const rows =
    resource.current && "value" in resource.current
      ? z.array(workItem).safeParse(resource.current.value.data)
      : undefined;
  const items = rows?.success ? rows.data : [];
  const pagination =
    resource.current && "value" in resource.current ? resource.current.value.meta.pagination?.offset : undefined;
  let error = rows && !rows.success ? "The server returned an unexpected work item response." : undefined;
  if (resource.current && "error" in resource.current) {
    error = resource.current.error;
  }
  const typeName = (id: string) => types.find((type) => type.id === id)?.name ?? "Unknown type";
  return (
    <section className="space-y-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <h1 className="text-2xl font-semibold tracking-tight">Work items</h1>
          <p className="text-sm text-muted-foreground">Find and track work across your workspace.</p>
        </div>
        {types.some((type) => type.status === "ACTIVE" && type.currentTemplate) && (
          <Button asChild className="h-11 lg:h-9">
            <Link href={routes.newWorkItem}>
              <Plus />
              Create work item
            </Link>
          </Button>
        )}
      </div>
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:max-w-80">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="h-11 pl-9 lg:h-9"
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
            value={typeId}
            onValueChange={(value) => {
              setTypeId(value);
              setPage(1);
            }}
          >
            <SelectTrigger aria-label="Work item type" className="h-11 lg:h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All types</SelectItem>
              {types.map((type) => (
                <SelectItem key={type.id} value={type.id}>
                  {type.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input
            aria-label="Filter status"
            placeholder="Status"
            className="h-11 w-32 lg:h-9"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(1);
            }}
          />
          <Select
            value={sort}
            onValueChange={(value) => {
              setSort(value);
              setPage(1);
            }}
          >
            <SelectTrigger aria-label="Sort work items" className="ml-auto h-11 lg:h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="-updatedAt">Updated: newest</SelectItem>
              <SelectItem value="updatedAt">Updated: oldest</SelectItem>
              <SelectItem value="title">Title: A–Z</SelectItem>
            </SelectContent>
          </Select>
        </div>
        {error && (
          <Alert variant="destructive">
            <AlertTitle>Unable to load work items</AlertTitle>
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
            Loading work items…
          </div>
        )}
        {!error && resource.current && items.length === 0 && (
          <div className="flex min-h-72 flex-col items-center justify-center gap-3 rounded-lg border p-8 text-center">
            <ClipboardList className="size-9 text-muted-foreground" />
            <h2 className="font-semibold">No work items found</h2>
            <p className="max-w-sm text-sm text-muted-foreground">
              Try changing your filters or create a work item to get started.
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
                    <TableRow key={item.id} className="h-14">
                      <TableCell className="max-w-sm whitespace-normal pl-4 font-medium">
                        <Link className="flex items-center gap-3 hover:text-primary" href={workItemPath(item.id)}>
                          <ClipboardList className="size-4 shrink-0 text-muted-foreground" />
                          {item.title}
                        </Link>
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary" className="rounded-md">
                          {item.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-muted-foreground">{typeName(item.ticketTypeId)}</TableCell>
                      <TableCell className="text-muted-foreground">{date.format(new Date(item.updatedAt))}</TableCell>
                      <TableCell>
                        <Button asChild variant="ghost" size="icon" aria-label={"Open " + item.title}>
                          <Link href={workItemPath(item.id)}>
                            <ChevronRight />
                          </Link>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <ul className="divide-y lg:hidden">
              {items.map((item) => (
                <li key={item.id}>
                  <Link href={workItemPath(item.id)} className="flex min-h-18 items-center gap-3 p-4">
                    <ClipboardList className="size-5 shrink-0 text-muted-foreground" />
                    <div className="min-w-0 flex-1 space-y-2">
                      <p className="font-medium">{item.title}</p>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        <Badge variant="secondary" className="rounded-md">
                          {item.status}
                        </Badge>
                        {typeName(item.ticketTypeId)} · {date.format(new Date(item.updatedAt))}
                      </div>
                    </div>
                    <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                  </Link>
                </li>
              ))}
            </ul>
            {pagination && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t p-4 text-sm text-muted-foreground">
                <span>
                  Showing {(pagination.currentPage - 1) * pagination.pageSize + 1}–
                  {(pagination.currentPage - 1) * pagination.pageSize + items.length} of {pagination.totalItems} work
                  items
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
