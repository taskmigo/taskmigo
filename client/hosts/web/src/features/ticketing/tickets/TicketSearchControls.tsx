"use client";

import {
  Alert,
  AlertDescription,
  AlertTitle,
  Button,
  FormInput,
  FormSelectTrigger,
  Label,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Select,
  SelectContent,
  SelectItem,
  SelectValue,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@taskmigo/ui";
import type { LanguageField, TicketSortRule, TicketType } from "@taskmigo/protocol";
import { ExpressionEditor, ExpressionFields, ExpressionPreview } from "#/features/shared/language/ExpressionEditor.tsx";
import { useExpressionAnalysis } from "#/features/shared/language/use-expression-analysis.ts";
import { useLanguageSchema } from "#/features/shared/language/use-language-schema.ts";
import {
  ArrowDown,
  ArrowDownUp,
  ArrowDownWideNarrow,
  ArrowUp,
  ArrowUpNarrowWide,
  ListFilter,
  Plus,
  X,
} from "lucide-react";
import { useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { TicketTypeBadge } from "#/features/ticketing/ticket-types/TicketTypeBadge.tsx";
import { emptyFilter, filterCount, validSorts, type TicketFilter, type SortDraft } from "./ticket-search-model";

type Choice = { value: string; label: string };

function QuerySelect({
  label,
  value,
  items,
  placeholder,
  onChange,
  disabled,
}: {
  label: string;
  value: string;
  items: Choice[];
  placeholder: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  return (
    <div className="min-w-0">
      <Select items={items} value={value} disabled={disabled} onValueChange={(next) => onChange(next ?? "")}>
        <FormSelectTrigger aria-label={label}>
          <SelectValue placeholder={placeholder} />
        </FormSelectTrigger>
        <SelectContent>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function fieldChoice(field: LanguageField) {
  return { value: field.path, label: field.path + " · " + field.valueType };
}

function moveSort(sorts: SortDraft[], id: string, direction: -1 | 1) {
  const index = sorts.findIndex((sort) => sort.id === id);
  const next = index + direction;
  if (index === -1 || next < 0 || next >= sorts.length) {
    return sorts;
  }

  const reordered = [...sorts];
  const current = reordered[index];
  const target = reordered[next];
  if (!current || !target) {
    return sorts;
  }
  reordered[index] = target;
  reordered[next] = current;

  return reordered;
}

type SearchPopoverProperties = {
  open: boolean;
  applying: boolean;
  onOpenChange: (open: boolean) => void;
};

function SearchPopover({
  open,
  applying,
  onOpenChange,
  name,
  count,
  children,
}: SearchPopoverProperties & { name: "Filter" | "Sort"; count: number; children: ReactNode }) {
  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (!applying) {
          onOpenChange(next);
        }
      }}
    >
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant={open || count > 0 ? "secondary" : "outline"}
            className="w-full sm:w-auto"
            disabled={applying}
          />
        }
      >
        {name === "Filter" ? (
          <ListFilter className="text-primary max-[400px]:hidden" />
        ) : (
          <ArrowDownUp className="text-primary max-[400px]:hidden" />
        )}
        {name + (count > 0 ? " (" + count + ")" : "")}
      </PopoverTrigger>
      <PopoverContent
        aria-label={name === "Filter" ? "Filter tickets" : "Sort tickets"}
        align="end"
        className="max-h-(--available-height) w-96 max-w-[calc(100vw-2rem)] gap-2.5 overflow-y-auto p-3"
      >
        <div className="flex shrink-0 items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            {name === "Filter" ? (
              <ListFilter className="size-4 text-primary" />
            ) : (
              <ArrowDownUp className="size-4 text-primary" />
            )}
            {name}
          </h2>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            iconOnly
            aria-label={"Close " + name.toLowerCase()}
            disabled={applying}
            onClick={() => onOpenChange(false)}
          >
            <X />
          </Button>
        </div>
        {open && children}
      </PopoverContent>
    </Popover>
  );
}

function DraftActions({
  applying,
  valid,
  reset,
  cancel,
  label,
}: {
  applying: boolean;
  valid: boolean;
  reset: () => void;
  cancel: () => void;
  label: string;
}) {
  return (
    <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t pt-2">
      <Button type="button" size="sm" variant="ghost" disabled={applying} onClick={reset}>
        Reset
      </Button>
      <div className="ml-auto flex gap-2">
        <Button type="button" size="sm" variant="outline" disabled={applying} onClick={cancel}>
          Cancel
        </Button>
        <Button type="submit" size="sm" aria-label={label} disabled={applying || !valid}>
          {applying ? "Applying…" : "Apply"}
        </Button>
      </div>
    </div>
  );
}

export function TicketFilterPopover({
  applied,
  types,
  onApply,
  ...popup
}: SearchPopoverProperties & {
  applied: TicketFilter;
  types: TicketType[];
  onApply: (filter: TicketFilter) => Promise<void>;
}) {
  return (
    <SearchPopover {...popup} name="Filter" count={filterCount(applied)}>
      <FilterDraft
        applied={applied}
        types={types}
        applying={popup.applying}
        onApply={onApply}
        onCancel={() => popup.onOpenChange(false)}
      />
    </SearchPopover>
  );
}

function FilterDraft({
  applied,
  types,
  applying,
  onApply,
  onCancel,
}: {
  applied: TicketFilter;
  types: TicketType[];
  applying: boolean;
  onApply: (filter: TicketFilter) => Promise<void>;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState(applied);
  const editor = useExpressionAnalysis("tickets.list", applied.expression, draft.mode === "expression");
  const [failure, setFailure] = useState(false);
  const [reference, setReference] = useState<"fields" | "preview">();
  const titleId = useId();
  const statusId = useId();

  const typeItems = [
    { value: "all", label: "All types" },
    ...types.map((type) => ({ value: type.id, label: type.name })),
  ];

  const valid = draft.mode === "basic" || editor.current?.valid === true;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!valid || applying) {
      return;
    }

    setFailure(false);
    try {
      await onApply({ ...draft, expression: editor.source });
    } catch {
      setFailure(true);
    }
  }

  return (
    <form aria-label="Ticket filters" className="space-y-3" onSubmit={(event) => void submit(event)}>
      <fieldset disabled={applying} className="min-w-0 space-y-3">
        <Tabs
          value={draft.mode}
          onValueChange={(value) => {
            if (value === "basic" || value === "expression") {
              setDraft((previous) => ({ ...previous, mode: value }));
              setReference(undefined);
            }
          }}
        >
          <TabsList appearance="segmented">
            <TabsTrigger className="flex-1" value="basic">
              Basic
            </TabsTrigger>
            <TabsTrigger className="flex-1" value="expression">
              Expression
            </TabsTrigger>
          </TabsList>
          <TabsContent value="basic" className="space-y-2.5 pt-2.5">
            <div className="space-y-1">
              <Label htmlFor={titleId}>Title</Label>
              <FormInput
                id={titleId}
                aria-label="Search by title"
                placeholder="Contains…"
                value={draft.title}
                onChange={(event) => setDraft((previous) => ({ ...previous, title: event.target.value }))}
              />
            </div>
            <div className="space-y-1">
              <Label>Ticket type</Label>
              <Select
                items={typeItems}
                value={draft.typeId}
                onValueChange={(value) => {
                  if (value !== null) {
                    setDraft((previous) => ({ ...previous, typeId: value }));
                  }
                }}
              >
                <FormSelectTrigger aria-label="Ticket type">
                  <SelectValue>
                    {draft.typeId === "all" ? (
                      "All types"
                    ) : (
                      <TicketTypeBadge type={types.find((type) => type.id === draft.typeId)} />
                    )}
                  </SelectValue>
                </FormSelectTrigger>
                <SelectContent>
                  {typeItems.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.value === "all" ? (
                        option.label
                      ) : (
                        <TicketTypeBadge type={types.find((type) => type.id === option.value)} surface="popover" />
                      )}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label htmlFor={statusId}>Status</Label>
              <FormInput
                id={statusId}
                aria-label="Filter status"
                placeholder="Any status"
                value={draft.status}
                onChange={(event) => setDraft((previous) => ({ ...previous, status: event.target.value }))}
              />
            </div>
          </TabsContent>
          <TabsContent value="expression" className="space-y-2.5 pt-2.5">
            <ExpressionEditor model={editor} onChange={editor.changeSource} placeholder={'object.status == "Open"'} />
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                aria-expanded={reference === "fields"}
                onClick={() => setReference((previous) => (previous === "fields" ? undefined : "fields"))}
              >
                Fields
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                aria-expanded={reference === "preview"}
                onClick={() => setReference((previous) => (previous === "preview" ? undefined : "preview"))}
              >
                Logical preview
              </Button>
            </div>
            {reference && (
              <div className="min-w-0 border-t pt-2">
                {reference === "fields" ? <ExpressionFields model={editor} /> : <ExpressionPreview model={editor} />}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </fieldset>
      {failure && (
        <Alert variant="destructive">
          <AlertTitle>Unable to apply filter</AlertTitle>
          <AlertDescription>
            Search could not be confirmed. Your applied search is unchanged. Try again.
          </AlertDescription>
        </Alert>
      )}
      <DraftActions
        applying={applying}
        valid={valid}
        label="Apply filters"
        cancel={onCancel}
        reset={() => {
          setDraft((previous) => ({ ...emptyFilter, mode: previous.mode }));
          editor.changeSource("", 0);
          setFailure(false);
        }}
      />
    </form>
  );
}

export function TicketSortPopover({
  applied,
  onApply,
  ...popup
}: SearchPopoverProperties & {
  applied: TicketSortRule[];
  onApply: (sorts: TicketSortRule[]) => Promise<void>;
}) {
  return (
    <SearchPopover {...popup} name="Sort" count={applied.length}>
      <SortDraftForm
        applied={applied}
        applying={popup.applying}
        onApply={onApply}
        onCancel={() => popup.onOpenChange(false)}
      />
    </SearchPopover>
  );
}

function SortDraftForm({
  applied,
  applying,
  onApply,
  onCancel,
}: {
  applied: TicketSortRule[];
  applying: boolean;
  onApply: (sorts: TicketSortRule[]) => Promise<void>;
  onCancel: () => void;
}) {
  const schema = useLanguageSchema("tickets.list");
  const nextDraftId = useRef(0);

  const [sorts, setSorts] = useState<SortDraft[]>(() =>
    (applied.length > 0 ? applied : [{ field: "updatedAt", direction: "desc" } as const]).map((sort, index) => ({
      ...sort,
      id: "sort-" + index,
    })),
  );

  const [failure, setFailure] = useState(false);
  const fields = schema.isSuccess ? (schema.data?.fields ?? []) : [];

  const defaultSort =
    sorts.length === 0 || (sorts.length === 1 && sorts[0]?.field === "updatedAt" && sorts[0].direction === "desc");

  const valid =
    defaultSort || (schema.isSuccess && schema.data !== null && !schema.isFetching && validSorts(sorts, fields));

  function updateSort(id: string, update: Partial<SortDraft>) {
    setSorts((previous) => previous.map((sort) => (sort.id === id ? { ...sort, ...update } : sort)));
    setFailure(false);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!valid || applying) {
      return;
    }

    setFailure(false);
    try {
      await onApply(defaultSort ? [] : sorts.map(({ field, direction }) => ({ field, direction })));
    } catch {
      setFailure(true);
    }
  }

  return (
    <form aria-label="Ticket sorting" className="space-y-3" onSubmit={(event) => void submit(event)}>
      {(schema.isError || schema.data === null) && (
        <Alert variant="destructive">
          <AlertTitle>Sort fields unavailable</AlertTitle>
          <AlertDescription>
            <Button type="button" variant="outline" onClick={() => void schema.refetch()}>
              Retry analysis
            </Button>
          </AlertDescription>
        </Alert>
      )}
      {schema.isFetching && (
        <p role="status" className="text-xs text-muted-foreground">
          Loading sort fields…
        </p>
      )}
      <fieldset disabled={applying} className="min-w-0">
        <section aria-label="Advanced sorting" className="space-y-2">
          <p className="text-xs text-muted-foreground">Sort by field in order of priority.</p>
          {sorts.length === 0 && <p className="text-sm text-muted-foreground">Default: Updated, newest first.</p>}
          {sorts.map((sort, index) => {
            const number = index + 1;

            const options = fields.filter(
              (field) =>
                field.sortable && (field.path === sort.field || !sorts.some((other) => other.field === field.path)),
            );

            return (
              <div key={sort.id} className="space-y-1.5 border-b pb-2">
                <div className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-1.5">
                  <span className="text-xs font-medium tabular-nums text-muted-foreground">{number}</span>
                  <QuerySelect
                    label={"Sort field " + number}
                    value={sort.field}
                    items={options.map((field) => fieldChoice(field))}
                    placeholder="Select field"
                    onChange={(field) => updateSort(sort.id, { field })}
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    iconOnly
                    aria-label={
                      "Sort direction " + number + ": " + (sort.direction === "asc" ? "Ascending" : "Descending")
                    }
                    title={
                      sort.direction === "asc" ? "Ascending — switch to descending" : "Descending — switch to ascending"
                    }
                    onClick={() => updateSort(sort.id, { direction: sort.direction === "asc" ? "desc" : "asc" })}
                  >
                    {sort.direction === "asc" ? (
                      <ArrowUpNarrowWide className="text-primary" />
                    ) : (
                      <ArrowDownWideNarrow className="text-primary" />
                    )}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    iconOnly
                    aria-label={"Remove sort " + number}
                    onClick={() => setSorts((previous) => previous.filter((item) => item.id !== sort.id))}
                  >
                    <X />
                  </Button>
                </div>
                {sorts.length > 1 && (
                  <div className="flex items-center justify-end gap-1">
                    <span className="mr-auto text-xs text-muted-foreground">Priority {number}</span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      iconOnly
                      aria-label={"Move sort " + number + " up"}
                      disabled={index === 0}
                      onClick={() => setSorts((previous) => moveSort(previous, sort.id, -1))}
                    >
                      <ArrowUp />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      iconOnly
                      aria-label={"Move sort " + number + " down"}
                      disabled={index === sorts.length - 1}
                      onClick={() => setSorts((previous) => moveSort(previous, sort.id, 1))}
                    >
                      <ArrowDown />
                    </Button>
                  </div>
                )}
                {schema.isSuccess &&
                  schema.data !== null &&
                  !fields.some((field) => field.path === sort.field && field.sortable) && (
                    <p className="text-xs text-destructive" role="alert">
                      {sort.field ? "Selected sort field is unavailable: " + sort.field : "Choose a sortable field."}
                    </p>
                  )}
              </div>
            );
          })}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={!fields.some((field) => field.sortable && !sorts.some((sort) => sort.field === field.path))}
            onClick={() => {
              const id = "draft-" + nextDraftId.current++;

              setSorts((previous) => [...previous, { id, field: "", direction: "asc" }]);
            }}
          >
            <Plus />
            Add sort
          </Button>
        </section>
      </fieldset>
      {failure && (
        <Alert variant="destructive">
          <AlertTitle>Unable to apply sorting</AlertTitle>
          <AlertDescription>Your applied sorting is unchanged. Try again.</AlertDescription>
        </Alert>
      )}
      <DraftActions
        applying={applying}
        valid={valid}
        label="Apply sorting"
        cancel={onCancel}
        reset={() => {
          setSorts([{ id: "default", field: "updatedAt", direction: "desc" }]);
          setFailure(false);
        }}
      />
    </form>
  );
}
