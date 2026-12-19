"use client";

import { useQuery } from "@tanstack/react-query";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";
import type { TicketHistoryChange, TicketHistoryEvent } from "@taskmigo/protocol";
import { useSDK } from "@taskmigo/sdk-react";
import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Button } from "@taskmigo/ui/Button";
import { Pagination, PaginationContent, PaginationItem } from "@taskmigo/ui/Pagination";
import { SdkRequestError, unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import type { TemplateField } from "./ticket-form-values";
import {
  describeValue,
  diffText,
  isLongText,
  pageItems,
  type DiffLine,
  type DiffSegment,
  type HistoryValue,
} from "./ticket-history-model";

const pageSize = 10;
const customFieldPrefix = "customFields.";

/** Authorized per-Ticket history: newest first, numbered pages, one expanded event at a time. */
export function TicketHistory({ ticketId, fields }: { ticketId: string; fields: TemplateField[] }) {
  const t = useTranslations("tickets.history");
  const sdk = useSDK();
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState<string>();

  const resource = useQuery({
    queryKey: ["tickets", ticketId, "history", page],
    gcTime: 0,
    retry: false,
    queryFn: async ({ signal }) =>
      unwrapSdkResult(await sdk.tickets.history({ id: ticketId, page, pageSize }, { signal })),
  });

  const total = resource.data?.meta.pagination?.offset.totalPages ?? 1;
  const events = resource.data?.data;

  const denied =
    resource.error instanceof SdkRequestError && (resource.error.status === 403 || resource.error.status === 404);

  let body;
  if (resource.isPending) {
    body = <p role="status">{t("loading")}</p>;
  } else if (denied) {
    body = <p role="status">{t("denied")}</p>;
  } else if (resource.isError) {
    body = (
      <Alert variant="destructive">
        <AlertTitle>{t("failed")}</AlertTitle>
        <AlertDescription>
          <Button variant="outline" onClick={() => void resource.refetch()}>
            {t("retry")}
          </Button>
        </AlertDescription>
      </Alert>
    );
  } else if (!events || events.length === 0) {
    body = <p role="status">{t("empty")}</p>;
  } else {
    body = (
      <ol className="space-y-2">
        {events.map((event) => (
          <HistoryEvent
            key={event.id}
            event={event}
            fields={fields}
            open={openId === event.id}
            onToggle={() => setOpenId((current) => (current === event.id ? undefined : event.id))}
          />
        ))}
      </ol>
    );
  }

  return (
    <section aria-label={t("label")} className="space-y-3">
      <h2 className="font-semibold">{t("title")}</h2>
      {body}
      {total > 1 && (
        <HistoryPagination
          current={page}
          total={total}
          onChange={(next) => {
            setOpenId(undefined);
            setPage(next);
          }}
        />
      )}
    </section>
  );
}

function HistoryPagination({
  current,
  total,
  onChange,
}: {
  current: number;
  total: number;
  onChange: (page: number) => void;
}) {
  const t = useTranslations("tickets.history");

  return (
    <Pagination aria-label={t("pagination")} className="justify-end">
      <PaginationContent className="flex-wrap justify-end">
        <PaginationItem>
          <Button variant="ghost" disabled={current <= 1} onClick={() => onChange(current - 1)}>
            {t("previous")}
          </Button>
        </PaginationItem>
        {pageItems(current, total).map((item, index, items) => (
          <PaginationItem key={item === "gap" ? `gap-after-${items[index - 1]}` : item}>
            {item === "gap" ? (
              <span aria-hidden className="px-2 text-muted-foreground">
                …
              </span>
            ) : (
              <Button
                variant={item === current ? "outline" : "ghost"}
                aria-current={item === current ? "page" : undefined}
                aria-label={t("page", { page: item })}
                onClick={() => onChange(item)}
              >
                {item}
              </Button>
            )}
          </PaginationItem>
        ))}
        <PaginationItem>
          <Button variant="ghost" disabled={current >= total} onClick={() => onChange(current + 1)}>
            {t("next")}
          </Button>
        </PaginationItem>
      </PaginationContent>
    </Pagination>
  );
}

function HistoryEvent({
  event,
  fields,
  open,
  onToggle,
}: {
  event: TicketHistoryEvent;
  fields: TemplateField[];
  open: boolean;
  onToggle: () => void;
}) {
  const t = useTranslations("tickets.history");
  const format = useFormatter();
  const panelId = `history-${event.id}`;

  return (
    <li className="min-w-0 rounded-lg border bg-card text-card-foreground">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={onToggle}
        className="flex w-full flex-wrap items-baseline justify-between gap-x-4 gap-y-1 rounded-lg p-3 text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <span className="min-w-0 font-medium break-words">
          {t(`operation.${event.operation}`)} · {event.actor.username}
        </span>
        <span className="text-sm text-muted-foreground">
          {format.dateTime(new Date(event.occurredAt), { dateStyle: "medium", timeStyle: "short" })} ·{" "}
          {t("changeCount", { count: event.changes.length })}
        </span>
      </button>
      {open && (
        <div id={panelId} className="space-y-4 border-t p-3">
          {event.changes.map((change) => (
            <HistoryChange key={change.field} change={change} fields={fields} />
          ))}
        </div>
      )}
    </li>
  );
}

function HistoryChange({ change, fields }: { change: TicketHistoryChange; fields: TemplateField[] }) {
  const t = useTranslations("tickets.history");
  const label = fieldLabel(change.field, fields, (key) => t(`fields.${key}`));
  let body;
  if (change.sensitive) {
    body = <p className="text-muted-foreground">{t("sensitive")}</p>;
  } else if (isLongText(change)) {
    body = <TextChange before={change.before} after={change.after} />;
  } else {
    body = (
      <p className="flex flex-wrap items-baseline gap-2 break-words">
        <ValueText value={describeValue(change.before)} />
        <span aria-label={t("changedTo")}>→</span>
        <ValueText value={describeValue(change.after)} />
      </p>
    );
  }

  return (
    <div className="min-w-0 space-y-1">
      <h3 className="text-sm font-medium break-words text-muted-foreground">{label}</h3>
      {body}
    </div>
  );
}

function fieldLabel(field: string, fields: TemplateField[], common: (key: "title" | "status") => string) {
  if (field === "title" || field === "status") {
    return common(field);
  }
  const key = field.startsWith(customFieldPrefix) ? field.slice(customFieldPrefix.length) : field;

  return fields.find((candidate) => candidate.key === key)?.label ?? key;
}

function ValueText({ value }: { value: HistoryValue }) {
  const t = useTranslations("tickets.history");
  if (value.kind === "absent") {
    return <span className="text-muted-foreground italic">{t("absent")}</span>;
  }
  if (value.kind === "empty") {
    return <span className="text-muted-foreground italic">{t("emptyText")}</span>;
  }

  return <span className="min-w-0 break-words">{value.text}</span>;
}

function TextChange({ before, after }: { before: unknown; after: unknown }) {
  const t = useTranslations("tickets.history");
  const [complete, setComplete] = useState(false);
  const beforeValue = describeValue(before);
  const afterValue = describeValue(after);

  const diff = diffText(
    beforeValue.kind === "text" ? beforeValue.text : "",
    afterValue.kind === "text" ? afterValue.text : "",
  );

  return (
    <div className="space-y-2">
      {diff.kind === "diff" && !complete && (
        <>
          {diff.whitespaceOnly && <p className="text-sm text-muted-foreground">{t("whitespaceOnly")}</p>}
          <div className="max-w-full overflow-x-hidden rounded-md border bg-muted/30 font-mono text-sm">
            {diff.segments.map((segment) => (
              <Segment key={segment.start} segment={segment} />
            ))}
          </div>
        </>
      )}
      {(diff.kind === "too-large" || complete) && (
        <div className="space-y-2">
          {diff.kind === "too-large" && <p className="text-sm text-muted-foreground">{t("tooLarge")}</p>}
          <FullValue label={t("before")} value={beforeValue} />
          <FullValue label={t("after")} value={afterValue} />
        </div>
      )}
      {diff.kind === "diff" && (
        <Button variant="outline" onClick={() => setComplete((current) => !current)}>
          {complete ? t("showDiff") : t("showComplete")}
        </Button>
      )}
    </div>
  );
}

function FullValue({ label, value }: { label: string; value: HistoryValue }) {
  return (
    <div className="min-w-0">
      <p className="text-sm font-medium text-muted-foreground">{label}</p>
      <pre className="max-w-full rounded-md border bg-muted/30 p-2 font-mono text-sm break-words whitespace-pre-wrap">
        {value.kind === "text" ? value.text : ""}
      </pre>
      {value.kind !== "text" && <ValueText value={value} />}
    </div>
  );
}

function Segment({ segment }: { segment: DiffSegment }) {
  const t = useTranslations("tickets.history");
  const [revealed, setRevealed] = useState(false);
  if (segment.kind === "collapsed" && !revealed) {
    return (
      <Button variant="ghost" className="w-full justify-start" onClick={() => setRevealed(true)}>
        {t("unchanged", { count: segment.lines.length })}
      </Button>
    );
  }

  return (
    <>
      {segment.lines.map((line) => (
        <Line key={line.position} line={line} />
      ))}
    </>
  );
}

const lineStyle = {
  equal: "",
  add: "bg-emerald-500/15",
  remove: "bg-red-500/15",
} as const;

function Line({ line }: { line: DiffLine }) {
  const t = useTranslations("tickets.history");
  const sign = { equal: " ", add: "+", remove: "−" }[line.type];

  return (
    <div className={`flex gap-2 px-2 ${lineStyle[line.type]}`}>
      <span aria-hidden className="select-none">
        {sign}
      </span>
      {line.type !== "equal" && <span className="sr-only">{t(line.type === "add" ? "added" : "removed")}</span>}
      <span className="min-w-0 break-words whitespace-pre-wrap">{line.text || " "}</span>
    </div>
  );
}
