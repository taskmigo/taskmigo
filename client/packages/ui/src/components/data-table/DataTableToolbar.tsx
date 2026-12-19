"use client";

import type { ColumnFiltersState, SortingState } from "@tanstack/react-table";
import {
  ArrowDown,
  ArrowDownUp,
  ArrowDownWideNarrow,
  ArrowUp,
  ArrowUpNarrowWide,
  Columns3,
  ListFilter,
  Lock,
  Plus,
  X,
} from "lucide-react";
import { useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Alert, AlertDescription, AlertTitle } from "@taskmigo/shadcn/alert";
import { Checkbox } from "@taskmigo/shadcn/checkbox";
import { Label } from "@taskmigo/shadcn/label";
import { Popover, PopoverContent, PopoverTrigger } from "@taskmigo/shadcn/popover";
import { Select, SelectItem, SelectValue } from "@taskmigo/shadcn/select";
import { FormInput, FormSelectTrigger } from "../../forms";
import { SelectContent } from "../select/SelectContent";
import { Button } from "../button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../tabs/Tabs";
import {
  draftToFilters,
  draftToSorting,
  filtersToDraft,
  moveSort,
  validSortDraft,
  type FilterDraft,
  type SortDraft,
  initialSortDraft,
  isDefaultSort,
  type DefaultSort,
  type FilterOption,
  type SortFieldsModel,
  type ToolbarColumn,
} from "./data-table-model";

/** What the expression filter mode needs while its tab is edited. */
export interface ExpressionEditorModel {
  valid: boolean;
  node: ReactNode;
  /** Discards the edited source, for example when the filter is reset. */
  reset: () => void;
}

/**
 * An optional second filter mode, for example a query expression, supplied by the application.
 * `useEditor` is a hook; the slot must stay the same for the table's lifetime.
 */
export interface ExpressionFilterSlot {
  label?: string;
  useEditor: (state: { value: string; onChange: (value: string) => void; active: boolean }) => ExpressionEditorModel;
}

export interface DataTableSearch {
  sorting?: SortingState;
  columnFilters?: ColumnFiltersState;
  globalFilter?: string;
}

export interface DataTableToolbarProperties {
  columns: readonly ToolbarColumn[];
  /** Plural subject used in accessible names, for example "people". */
  subject: string;
  count?: string | undefined;
  sorting: SortingState | undefined;
  columnFilters: ColumnFiltersState | undefined;
  globalFilter: string | undefined;
  /** The Columns control is offered only when the owner handles visibility. */
  visibility: { defaults: readonly string[]; onChange: (visible: readonly string[]) => void } | undefined;
  expression: ExpressionFilterSlot | undefined;
  defaultSort: DefaultSort | undefined;
  /** Replaces the columns as the sortable fields. */
  sortFields: SortFieldsModel | undefined;
  onCommit: ((patch: DataTableSearch) => Promise<void>) | undefined;
}

type Panel = "filter" | "sort" | "columns";

function usePanels(onCommit: ((patch: DataTableSearch) => Promise<void>) | undefined) {
  const [panel, setPanel] = useState<Panel>();
  const [applying, setApplying] = useState(false);

  function change(name: Panel, open: boolean) {
    if (applying) {
      return;
    }

    setPanel((previous) => {
      if (open) {
        return name;
      }

      return previous === name ? undefined : previous;
    });
  }

  async function commit(patch: DataTableSearch) {
    setApplying(true);
    try {
      await onCommit?.(patch);
      setPanel(undefined);
    } finally {
      setApplying(false);
    }
  }

  return { panel, applying, change, commit };
}

interface PanelState {
  panel: Panel | undefined;
  applying: boolean;
  change: (name: Panel, open: boolean) => void;
  commit: (patch: DataTableSearch) => Promise<void>;
}

function FilterMenu({
  panels,
  subject,
  columns,
  columnFilters,
  globalFilter,
  expression,
}: {
  panels: PanelState;
  subject: string;
  columns: readonly ToolbarColumn[];
  columnFilters: ColumnFiltersState;
  globalFilter: string | undefined;
  expression: ExpressionFilterSlot | undefined;
}) {
  const { panel, applying, change, commit } = panels;

  return (
    <MenuShell
      name="Filter"
      icon={<ListFilter />}
      label={"Filter " + subject}
      count={globalFilter ? 1 : columnFilters.length}
      open={panel === "filter"}
      applying={applying}
      onOpenChange={(open) => change("filter", open)}
    >
      <FilterForm
        columns={columns}
        formLabel={subject + " filters"}
        applied={{ columnFilters, globalFilter: globalFilter ?? "" }}
        expression={expression}
        applying={applying}
        onApply={(patch) => commit(patch)}
        onCancel={() => change("filter", false)}
      />
    </MenuShell>
  );
}

function SortMenu({
  panels,
  subject,
  columns,
  sorting,
  defaultSort,
  sortFields,
}: {
  panels: PanelState;
  subject: string;
  columns: readonly ToolbarColumn[];
  sorting: SortingState;
  defaultSort: DefaultSort | undefined;
  sortFields: SortFieldsModel | undefined;
}) {
  const { panel, applying, change, commit } = panels;

  const model = sortFields ?? {
    fields: columns.map(({ id, label }) => ({ id, label })),
    state: "ready" as const,
    retry: () => {},
  };

  return (
    <MenuShell
      name="Sort"
      icon={<ArrowDownUp />}
      label={"Sort " + subject}
      count={sorting.length}
      open={panel === "sort"}
      applying={applying}
      onOpenChange={(open) => change("sort", open)}
    >
      <SortForm
        model={model}
        formLabel={subject + " sorting"}
        applied={sorting}
        defaultSort={defaultSort}
        applying={applying}
        onApply={(next) => commit({ sorting: next })}
        onCancel={() => change("sort", false)}
      />
    </MenuShell>
  );
}

export function DataTableToolbar(properties: DataTableToolbarProperties) {
  const {
    columns,
    subject,
    count,
    sorting,
    columnFilters,
    globalFilter,
    visibility,
    expression,
    defaultSort,
    sortFields,
    onCommit,
  } = properties;

  const panels = usePanels(onCommit);
  const filterable = columns.filter((column) => column.filter);
  const sortable = columns.filter((column) => column.canSort);
  const filtering = onCommit !== undefined && columnFilters !== undefined && (filterable.length > 0 || expression);

  const sortingOn =
    onCommit !== undefined && sorting !== undefined && (sortable.length > 0 || sortFields !== undefined);

  if (!filtering && !sortingOn && !visibility && !count) {
    return;
  }

  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      {Boolean(count) && <p className="text-sm text-muted-foreground">{count}</p>}
      <div className="grid grid-cols-3 gap-2 sm:order-2 sm:flex" role="group" aria-label={subject + " list controls"}>
        {filtering && (
          <FilterMenu
            panels={panels}
            subject={subject}
            columns={filterable}
            columnFilters={columnFilters}
            globalFilter={globalFilter}
            expression={expression}
          />
        )}
        {sortingOn && (
          <SortMenu
            panels={panels}
            subject={subject}
            columns={sortable}
            sorting={sorting}
            defaultSort={defaultSort}
            sortFields={sortFields}
          />
        )}
        {visibility && (
          <ColumnsMenu
            columns={columns.filter((column) => !column.filterOnly)}
            defaults={visibility.defaults}
            open={panels.panel === "columns"}
            disabled={panels.applying}
            onOpenChange={(open) => panels.change("columns", open)}
            onChange={visibility.onChange}
          />
        )}
      </div>
    </div>
  );
}

function MenuShell({
  name,
  icon,
  label,
  count,
  open,
  applying,
  onOpenChange,
  children,
}: {
  name: "Filter" | "Sort";
  icon: ReactNode;
  label: string;
  count: number;
  open: boolean;
  applying: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
}) {
  return (
    <Popover open={open} onOpenChange={onOpenChange}>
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
        <span className="text-primary max-[400px]:hidden [&_svg]:size-4">{icon}</span>
        {name + (count > 0 ? " (" + count + ")" : "")}
      </PopoverTrigger>
      <PopoverContent
        aria-label={label}
        align="end"
        className="max-h-(--available-height) w-96 max-w-[calc(100vw-2rem)] gap-2.5 overflow-y-auto p-3"
      >
        <div className="flex shrink-0 items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <span className="text-primary [&_svg]:size-4">{icon}</span>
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

function ColumnsMenu({
  columns,
  defaults,
  open,
  disabled,
  onOpenChange,
  onChange,
}: {
  columns: readonly ToolbarColumn[];
  defaults: readonly string[];
  open: boolean;
  disabled: boolean;
  onOpenChange: (open: boolean) => void;
  onChange: (visible: readonly string[]) => void;
}) {
  const id = useId();
  const locked = columns.filter((column) => !column.canHide);
  const optional = columns.filter((column) => column.canHide);
  const visible = optional.filter((column) => column.visible).map((column) => column.id);
  const defaultSet = new Set(defaults);
  const changed = visible.length !== defaults.length || visible.some((name) => !defaultSet.has(name));

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant={open || changed ? "secondary" : "outline"}
            className="w-full sm:w-auto"
            disabled={disabled}
          />
        }
      >
        <Columns3 className="text-primary max-[400px]:hidden" />
        Columns
      </PopoverTrigger>
      <PopoverContent
        aria-label="Visible columns"
        align="end"
        className="max-h-(--available-height) w-64 max-w-[calc(100vw-2rem)] gap-1 overflow-y-auto p-3"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <Columns3 className="size-4 text-primary" />
            Columns
          </h2>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            iconOnly
            aria-label="Close columns"
            onClick={() => onOpenChange(false)}
          >
            <X />
          </Button>
        </div>
        {locked.map((column) => (
          <Label
            key={column.id}
            htmlFor={id + column.id}
            className="min-h-8 gap-2 rounded-md text-muted-foreground pointer-coarse:min-h-11"
          >
            <Checkbox id={id + column.id} checked disabled aria-label={column.label + " (always visible)"} />
            <span>{column.label}</span>
            <span className="ml-auto flex w-8 shrink-0 items-center justify-center pointer-coarse:w-11">
              <Lock className="size-3.5" aria-hidden="true" />
            </span>
          </Label>
        ))}
        {optional.map((column) => (
          <Label
            key={column.id}
            htmlFor={id + column.id}
            className="min-h-8 cursor-pointer gap-2 rounded-md hover:bg-accent pointer-coarse:min-h-11"
          >
            <Checkbox
              id={id + column.id}
              checked={column.visible}
              onCheckedChange={(checked) =>
                onChange(
                  optional.filter((item) => (item.id === column.id ? checked : item.visible)).map((item) => item.id),
                )
              }
            />
            <span>{column.label}</span>
          </Label>
        ))}
        <div className="mt-1 flex items-center justify-between gap-2 border-t pt-1">
          <p className="text-xs text-muted-foreground">
            {visible.length + locked.length} of {columns.length} visible
          </p>
          <Button type="button" variant="ghost" size="sm" onClick={() => onChange(defaults)}>
            Reset
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

function FilterForm({
  columns,
  formLabel,
  applied,
  expression,
  applying,
  onApply,
  onCancel,
}: {
  columns: readonly ToolbarColumn[];
  formLabel: string;
  applied: { columnFilters: ColumnFiltersState; globalFilter: string };
  expression: ExpressionFilterSlot | undefined;
  applying: boolean;
  onApply: (patch: DataTableSearch) => Promise<void>;
  onCancel: () => void;
}) {
  const id = useId();
  const [mode, setMode] = useState<"basic" | "expression">(applied.globalFilter ? "expression" : "basic");
  const [draft, setDraft] = useState<FilterDraft>(() => filtersToDraft(applied.columnFilters));
  const [source, setSource] = useState(applied.globalFilter);
  const [failure, setFailure] = useState(false);
  // The slot is fixed for the table's lifetime, so the hook order never changes.
  // oxlint-disable-next-line react-hooks/rules-of-hooks
  const editor = expression?.useEditor({ value: source, onChange: setSource, active: mode === "expression" });
  const valid = mode === "basic" || !editor || editor.valid;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!valid || applying) {
      return;
    }

    setFailure(false);
    try {
      await onApply({
        // The basic criteria are kept while an expression is applied, but only the expression filters.
        columnFilters: draftToFilters(
          draft,
          columns.map((column) => column.id),
        ),
        globalFilter: mode === "expression" && expression ? source.trim() : "",
      });
    } catch {
      setFailure(true);
    }
  }

  const basic = columns.map((column) => {
    const { filter } = column;
    const value = draft[column.id] ?? "";
    const set = (next: string) => setDraft((previous) => ({ ...previous, [column.id]: next }));

    if (filter?.kind === "select") {
      const items: FilterOption[] = [{ value: "", label: filter.anyLabel }, ...filter.options];

      return (
        <div key={column.id} className="space-y-1">
          <Label>{filter.label ?? column.label}</Label>
          <Select items={items} value={value} onValueChange={(next) => set(next ?? "")}>
            <FormSelectTrigger aria-label={filter.ariaLabel ?? column.label}>
              <SelectValue>{items.find((item) => item.value === value)?.node ?? undefined}</SelectValue>
            </FormSelectTrigger>
            <SelectContent>
              {items.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.itemNode ?? item.node ?? item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      );
    }

    return (
      <div key={column.id} className="space-y-1">
        <Label htmlFor={id + column.id}>{filter?.label ?? column.label}</Label>
        <FormInput
          id={id + column.id}
          {...(filter?.kind === "text" && filter.ariaLabel ? { "aria-label": filter.ariaLabel } : {})}
          placeholder={filter?.kind === "text" ? (filter.placeholder ?? "Contains…") : "Contains…"}
          value={value}
          onChange={(event) => set(event.target.value)}
        />
      </div>
    );
  });

  return (
    <form aria-label={formLabel} className="space-y-3" onSubmit={(event) => void submit(event)}>
      <fieldset disabled={applying} className="min-w-0 space-y-3">
        {expression ? (
          <Tabs value={mode} onValueChange={(value) => setMode(value === "expression" ? "expression" : "basic")}>
            <TabsList appearance="segmented">
              <TabsTrigger className="flex-1" value="basic">
                Basic
              </TabsTrigger>
              <TabsTrigger className="flex-1" value="expression">
                {expression.label ?? "Expression"}
              </TabsTrigger>
            </TabsList>
            <TabsContent value="basic" className="space-y-2.5 pt-2.5">
              {basic}
            </TabsContent>
            <TabsContent value="expression" className="space-y-2.5 pt-2.5">
              {editor?.node}
            </TabsContent>
          </Tabs>
        ) : (
          <div className="space-y-2.5">{basic}</div>
        )}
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
          setDraft({});
          setSource("");
          editor?.reset();
          setFailure(false);
        }}
      />
    </form>
  );
}

function SortForm({
  model,
  formLabel,
  applied,
  defaultSort,
  applying,
  onApply,
  onCancel,
}: {
  model: SortFieldsModel;
  formLabel: string;
  applied: SortingState;
  defaultSort: DefaultSort | undefined;
  applying: boolean;
  onApply: (sorting: SortingState) => Promise<void>;
  onCancel: () => void;
}) {
  const nextKey = useRef(0);
  const [draft, setDraft] = useState<SortDraft[]>(() => initialSortDraft(applied, defaultSort));
  const [failure, setFailure] = useState(false);
  const { fields } = model;
  const ids = fields.map((field) => field.id);
  const idSet = new Set(ids);
  const ready = model.state === "ready";
  const isDefault = isDefaultSort(draft, defaultSort);
  const valid = isDefault || (ready && validSortDraft(draft, ids));

  function update(key: string, change: Partial<SortDraft>) {
    setDraft((previous) => previous.map((sort) => (sort.key === key ? { ...sort, ...change } : sort)));
    setFailure(false);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!valid || applying) {
      return;
    }

    setFailure(false);
    try {
      await onApply(isDefault ? [] : draftToSorting(draft));
    } catch {
      setFailure(true);
    }
  }

  return (
    <form aria-label={formLabel} className="space-y-3" onSubmit={(event) => void submit(event)}>
      {model.state === "unavailable" && (
        <Alert variant="destructive">
          <AlertTitle>Sort fields unavailable</AlertTitle>
          <AlertDescription>
            <Button type="button" variant="outline" onClick={model.retry}>
              Retry analysis
            </Button>
          </AlertDescription>
        </Alert>
      )}
      {model.state === "loading" && (
        <p role="status" className="text-xs text-muted-foreground">
          Loading sort fields…
        </p>
      )}
      <fieldset disabled={applying} className="min-w-0">
        <section aria-label="Advanced sorting" className="space-y-2">
          <p className="text-xs text-muted-foreground">Sort by field in order of priority.</p>
          {draft.length === 0 && (
            <p className="text-sm text-muted-foreground">{defaultSort?.description ?? "Default order."}</p>
          )}
          {draft.map((sort, index) => {
            const number = index + 1;

            const options = fields.filter(
              (field) => field.id === sort.id || !draft.some((other) => other.id === field.id),
            );

            return (
              <div key={sort.key} className="space-y-1.5 border-b pb-2">
                <div className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-1.5">
                  <span className="text-xs font-medium tabular-nums text-muted-foreground">{number}</span>
                  <div className="min-w-0">
                    <Select
                      items={options.map((field) => ({ value: field.id, label: field.label }))}
                      value={sort.id}
                      onValueChange={(next) => update(sort.key, { id: next ?? "" })}
                    >
                      <FormSelectTrigger aria-label={"Sort field " + number}>
                        <SelectValue placeholder="Select field" />
                      </FormSelectTrigger>
                      <SelectContent>
                        {options.map((field) => (
                          <SelectItem key={field.id} value={field.id}>
                            {field.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    iconOnly
                    aria-label={"Sort direction " + number + ": " + (sort.desc ? "Descending" : "Ascending")}
                    title={sort.desc ? "Descending — switch to ascending" : "Ascending — switch to descending"}
                    onClick={() => update(sort.key, { desc: !sort.desc })}
                  >
                    {sort.desc ? (
                      <ArrowDownWideNarrow className="text-primary" />
                    ) : (
                      <ArrowUpNarrowWide className="text-primary" />
                    )}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    iconOnly
                    aria-label={"Remove sort " + number}
                    onClick={() => setDraft((previous) => previous.filter((item) => item.key !== sort.key))}
                  >
                    <X />
                  </Button>
                </div>
                {draft.length > 1 && (
                  <div className="flex items-center justify-end gap-1">
                    <span className="mr-auto text-xs text-muted-foreground">Priority {number}</span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      iconOnly
                      aria-label={"Move sort " + number + " up"}
                      disabled={index === 0}
                      onClick={() => setDraft((previous) => moveSort(previous, sort.key, -1))}
                    >
                      <ArrowUp />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      iconOnly
                      aria-label={"Move sort " + number + " down"}
                      disabled={index === draft.length - 1}
                      onClick={() => setDraft((previous) => moveSort(previous, sort.key, 1))}
                    >
                      <ArrowDown />
                    </Button>
                  </div>
                )}
                {ready && !idSet.has(sort.id) && (
                  <p className="text-xs text-destructive" role="alert">
                    {sort.id ? "Selected sort field is unavailable: " + sort.id : "Choose a sortable field."}
                  </p>
                )}
              </div>
            );
          })}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={fields.every((field) => draft.some((sort) => sort.id === field.id))}
            onClick={() => {
              const key = "draft-" + nextKey.current++;

              setDraft((previous) => [...previous, { key, id: "", desc: false }]);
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
          setDraft(initialSortDraft([], defaultSort));
          setFailure(false);
        }}
      />
    </form>
  );
}
