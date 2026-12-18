"use client";

import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Button } from "@taskmigo/ui/Button";
import { FormSelectTrigger } from "@taskmigo/ui/Form";
import { Select, SelectContent, SelectItem, SelectValue } from "@taskmigo/ui/Select";
import type { LanguageContext, LanguageField, SortRule } from "@taskmigo/protocol";
import { useLanguageSchema } from "#/features/shared/language/use-language-schema.ts";
import { ArrowDown, ArrowDownWideNarrow, ArrowUp, ArrowUpNarrowWide, Plus, X } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { DraftActions, SearchPopover, type SearchPopoverProperties } from "./SearchPopover";
import { initialSortDrafts, isDefaultSort, validSorts, type SortDraft } from "./sort-model";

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

/** Multi-field sorting in priority order; `defaultSort` is the order used when nothing is applied. */
export function SortPopover({
  context,
  applied,
  defaultSort,
  defaultDescription,
  label,
  formLabel,
  onApply,
  ...popup
}: SearchPopoverProperties & {
  context: LanguageContext;
  applied: SortRule[];
  defaultSort?: SortRule;
  defaultDescription: string;
  label: string;
  formLabel: string;
  onApply: (sorts: SortRule[]) => Promise<void>;
}) {
  return (
    <SearchPopover {...popup} name="Sort" label={label} count={applied.length}>
      <SortDraftForm
        context={context}
        applied={applied}
        defaultSort={defaultSort}
        defaultDescription={defaultDescription}
        formLabel={formLabel}
        applying={popup.applying}
        onApply={onApply}
        onCancel={() => popup.onOpenChange(false)}
      />
    </SearchPopover>
  );
}

function SortDraftForm({
  context,
  applied,
  defaultSort,
  defaultDescription,
  formLabel,
  applying,
  onApply,
  onCancel,
}: {
  context: LanguageContext;
  applied: SortRule[];
  defaultSort: SortRule | undefined;
  defaultDescription: string;
  formLabel: string;
  applying: boolean;
  onApply: (sorts: SortRule[]) => Promise<void>;
  onCancel: () => void;
}) {
  const schema = useLanguageSchema(context);
  const nextDraftId = useRef(0);

  const [sorts, setSorts] = useState<SortDraft[]>(() => initialSortDrafts(applied, defaultSort));

  const [failure, setFailure] = useState(false);
  const fields = schema.isSuccess ? (schema.data?.fields ?? []) : [];

  const isDefault = isDefaultSort(sorts, defaultSort);

  const valid =
    isDefault || (schema.isSuccess && schema.data !== null && !schema.isFetching && validSorts(sorts, fields));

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
      await onApply(isDefault ? [] : sorts.map(({ field, direction }) => ({ field, direction })));
    } catch {
      setFailure(true);
    }
  }

  return (
    <form aria-label={formLabel} className="space-y-3" onSubmit={(event) => void submit(event)}>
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
          {sorts.length === 0 && <p className="text-sm text-muted-foreground">{defaultDescription}</p>}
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
          setSorts(defaultSort ? [{ ...defaultSort, id: "default" }] : []);
          setFailure(false);
        }}
      />
    </form>
  );
}
