"use client";

import { useQuery } from "@tanstack/react-query";
import { ChevronDown } from "lucide-react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { z } from "zod";
import { useSDK } from "@taskmigo/sdk-react";
import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Button } from "@taskmigo/ui/Button";
import { Pagination, PaginationContent, PaginationItem } from "@taskmigo/ui/Pagination";
import { SdkRequestError } from "#/internal/shared/resources/sdk-result.ts";
import type { DataSource } from "../../definition.ts";
import { displayText } from "../../display-text.ts";
import { optionText, selectedKeys, type ValueDefinition } from "../../dynamic-values.ts";
import { readRows } from "../../operations.ts";
import {
  compareText,
  describeValue,
  isLongText,
  pageItems,
  recordedEvent,
  type HistoryValue,
  type RecordedChange,
  type RecordedEvent,
} from "./recorded-change.ts";
import { TextDiff } from "./TextDiff.tsx";

const pageSize = 10;

/** How the names of changed fields are shown. */
export interface FieldNames {
  /** The names of the fixed fields of the record. */
  labels: Readonly<Record<string, string>>;
  /** The definitions of its other fields, whose recorded names start with `prefix`. */
  definitions: readonly ValueDefinition[];
  prefix: string;
}

const operationStyle = {
  CREATE: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  UPDATE: "bg-primary/10 text-primary",
  DELETE: "bg-red-500/15 text-red-700 dark:text-red-300",
} as const;

/** The recorded changes of one record: newest first, numbered pages, one expanded event at a time. */
export function ChangeHistory({ source, title, names }: { source: DataSource; title: string; names: FieldNames }) {
  const t = useTranslations("components.history");
  const sdk = useSDK();
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState<string>();

  const resource = useQuery({
    queryKey: ["apps", source.operation, source.input, page],
    gcTime: 0,
    retry: false,
    queryFn: async ({ signal }) => {
      const input = { ...source.input, page, pageSize };
      const { rows, totalPages } = await readRows(sdk, { operation: source.operation, input }, signal);

      return { events: z.array(recordedEvent).parse(rows), totalPages };
    },
  });

  const total = resource.data?.totalPages ?? 1;
  const events = resource.data?.events;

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
            names={names}
            open={openId === event.id}
            onToggle={() => setOpenId((current) => (current === event.id ? undefined : event.id))}
          />
        ))}
      </ol>
    );
  }

  return (
    <div className="space-y-3">
      <h2 className="font-semibold">{title}</h2>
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
    </div>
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
  const t = useTranslations("components.history");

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
  names,
  open,
  onToggle,
}: {
  event: RecordedEvent;
  names: FieldNames;
  open: boolean;
  onToggle: () => void;
}) {
  const t = useTranslations("components.history");
  const format = useFormatter();
  const panelId = `history-${event.id}`;

  return (
    <li className="min-w-0 overflow-hidden rounded-lg border bg-card text-card-foreground">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={onToggle}
        className="flex w-full items-center gap-3 p-3 text-left hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset"
      >
        <ChevronDown
          aria-hidden
          className={`size-4 shrink-0 text-muted-foreground transition-transform ${open ? "" : "-rotate-90"}`}
        />
        <span className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <span className="flex min-w-0 items-center gap-2">
            <span className={`shrink-0 rounded-md px-2 py-0.5 text-xs font-medium ${operationStyle[event.operation]}`}>
              {t(`operation.${event.operation}`)}
            </span>
            <span className="min-w-0 font-medium break-words">{event.actor.username}</span>
          </span>
          <span className="text-sm text-muted-foreground">
            {format.dateTime(new Date(event.occurredAt), { dateStyle: "medium", timeStyle: "short" })} ·{" "}
            {t("changeCount", { count: event.changes.length })}
          </span>
        </span>
      </button>
      {open && (
        <div id={panelId} className="space-y-5 border-t bg-muted/20 p-4">
          {event.changes.map((change) => (
            <HistoryChange key={change.field} change={change} names={names} />
          ))}
        </div>
      )}
    </li>
  );
}

function HistoryChange({ change, names }: { change: RecordedChange; names: FieldNames }) {
  const t = useTranslations("components.history");
  const locale = useLocale();
  const field = definitionOf(change.field, names);

  const label =
    names.labels[change.field] ?? displayText(field?.labels, locale) ?? humanize(keyOf(change.field, names));

  // Recorded option keys stay readable: each one shows the label of this record's own definition.
  const describe = (value: unknown) =>
    describeValue(
      field?.dataType === "ENUM" && value !== null && value !== undefined
        ? selectedKeys(value).map((key) => optionText(field, key, locale))
        : value,
    );

  let body;
  if (change.sensitive) {
    body = <p className="text-muted-foreground">{t("sensitive")}</p>;
  } else if (isLongText(change)) {
    body = <TextChange before={change.before} after={change.after} label={label} />;
  } else {
    body = (
      <p className="flex flex-wrap items-center gap-2 break-words">
        <span className="min-w-0 rounded-md bg-red-500/10 px-2 py-0.5">
          <ValueText value={describe(change.before)} />
        </span>
        <span aria-label={t("changedTo")} className="text-muted-foreground">
          →
        </span>
        <span className="min-w-0 rounded-md bg-emerald-500/10 px-2 py-0.5">
          <ValueText value={describe(change.after)} />
        </span>
      </p>
    );
  }

  return (
    <div className="min-w-0 space-y-1">
      <h3 className="text-xs font-semibold tracking-wide break-words text-muted-foreground uppercase">{label}</h3>
      {body}
    </div>
  );
}

function keyOf(field: string, { prefix }: FieldNames) {
  return field.startsWith(prefix) ? field.slice(prefix.length) : field;
}

function definitionOf(field: string, names: FieldNames) {
  return Object.hasOwn(names.labels, field)
    ? undefined
    : names.definitions.find(({ key }) => key === keyOf(field, names));
}

function humanize(key: string) {
  const words = key
    .replaceAll(/[_.-]+/g, " ")
    .replaceAll(/([a-z])([A-Z])/g, "$1 $2")
    .trim()
    .toLowerCase();

  return words.charAt(0).toUpperCase() + words.slice(1);
}

function ValueText({ value }: { value: HistoryValue }) {
  const t = useTranslations("components.history");
  if (value.kind === "absent") {
    return <span className="text-muted-foreground italic">{t("absent")}</span>;
  }
  if (value.kind === "empty") {
    return <span className="text-muted-foreground italic">{t("emptyText")}</span>;
  }

  return <span className="min-w-0 break-words">{value.text}</span>;
}

function TextChange({ before, after, label }: { before: unknown; after: unknown; label: string }) {
  const t = useTranslations("components.history");
  const [complete, setComplete] = useState(false);
  const beforeValue = describeValue(before);
  const afterValue = describeValue(after);

  const comparison = compareText(
    beforeValue.kind === "text" ? beforeValue.text : "",
    afterValue.kind === "text" ? afterValue.text : "",
  );

  return (
    <div className="space-y-2">
      {comparison.kind === "diff" && !complete && (
        <>
          {comparison.whitespaceOnly && <p className="text-sm text-muted-foreground">{t("whitespaceOnly")}</p>}
          <TextDiff
            before={beforeValue.kind === "text" ? beforeValue.text : ""}
            after={afterValue.kind === "text" ? afterValue.text : ""}
            label={t("diffLabel", { field: label })}
            unchangedLines={t("unchanged", { count: "$" })}
            showWhitespace={comparison.whitespaceOnly}
          />
        </>
      )}
      {(comparison.kind === "too-large" || complete) && (
        <div className="grid gap-3 md:grid-cols-2">
          {comparison.kind === "too-large" && (
            <p className="text-sm text-muted-foreground md:col-span-2">{t("tooLarge")}</p>
          )}
          <FullValue label={t("before")} value={beforeValue} />
          <FullValue label={t("after")} value={afterValue} />
        </div>
      )}
      {comparison.kind === "diff" && (
        <Button variant="outline" size="sm" onClick={() => setComplete((current) => !current)}>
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
