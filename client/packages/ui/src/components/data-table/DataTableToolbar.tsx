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
  type LucideIcon,
} from "lucide-react";
import { useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Alert, AlertDescription, AlertTitle } from "@taskmigo/shadcn/alert";
import { Checkbox } from "@taskmigo/shadcn/checkbox";
import { Label } from "@taskmigo/shadcn/label";
import { Popover, PopoverContent, PopoverTrigger } from "@taskmigo/shadcn/popover";
import { Select, SelectItem, SelectValue } from "@taskmigo/shadcn/select";
import { FormInput, FormSelectTrigger } from "../../forms";
import { useUiLabels } from "../../labels/UiLabels";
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
  const labels = useUiLabels().dataTable;

  return (
    <MenuShell
      kind="filter"
      icon={ListFilter}
      label={labels.filterSubject(subject)}
      count={globalFilter ? 1 : columnFilters.length}
      open={panel === "filter"}
      applying={applying}
      onOpenChange={(open) => change("filter", open)}
    >
      <FilterForm
        columns={columns}
        formLabel={labels.filterForm(subject)}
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
  const labels = useUiLabels().dataTable;

  const model = sortFields ?? {
    fields: columns.map(({ id, label }) => ({ id, label })),
    state: "ready" as const,
    retry: () => {},
  };

  return (
    <MenuShell
      kind="sort"
      icon={ArrowDownUp}
      label={labels.sortSubject(subject)}
      count={sorting.length}
      open={panel === "sort"}
      applying={applying}
      onOpenChange={(open) => change("sort", open)}
    >
      <SortForm
        model={model}
        formLabel={labels.sortForm(subject)}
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
  const labels = useUiLabels().dataTable;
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
      <div
        className="grid grid-cols-3 gap-2 sm:order-2 sm:ml-auto sm:flex"
        role="group"
        aria-label={labels.listControls(subject)}
      >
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
  kind,
  icon: Icon,
  label,
  count,
  open,
  applying,
  onOpenChange,
  children,
}: {
  kind: "filter" | "sort";
  icon: LucideIcon;
  label: string;
  count: number;
  open: boolean;
  applying: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
}) {
  const labels = useUiLabels().dataTable;
  const name = kind === "filter" ? labels.filter : labels.sort;

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger
        render={<Button type="button" variant="outline" className="w-full sm:w-auto" disabled={applying} />}
      >
        <Icon />
        {name + (count > 0 ? " (" + count + ")" : "")}
      </PopoverTrigger>
      <PopoverContent
        aria-label={label}
        align="end"
        className="max-h-(--available-height) w-96 max-w-[calc(100vw-2rem)] gap-2.5 overflow-y-auto p-3"
      >
        <div className="flex shrink-0 items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <Icon className="size-4 text-primary" />
            {name}
          </h2>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            iconOnly
            aria-label={kind === "filter" ? labels.closeFilter : labels.closeSort}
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
  const labels = useUiLabels().dataTable;

  return (
    <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t pt-2">
      <Button type="button" size="sm" variant="ghost" disabled={applying} onClick={reset}>
        {labels.reset}
      </Button>
      <div className="ml-auto flex gap-2">
        <Button type="button" size="sm" variant="outline" disabled={applying} onClick={cancel}>
          {labels.cancel}
        </Button>
        <Button type="submit" size="sm" aria-label={label} disabled={applying || !valid}>
          {applying ? labels.applying : labels.apply}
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
  const labels = useUiLabels().dataTable;
  const id = useId();
  const locked = columns.filter((column) => !column.canHide);
  const optional = columns.filter((column) => column.canHide);
  const visible = optional.filter((column) => column.visible).map((column) => column.id);

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger
        render={<Button type="button" variant="outline" className="w-full sm:w-auto" disabled={disabled} />}
      >
        <Columns3 />
        {labels.columns}
      </PopoverTrigger>
      <PopoverContent
        aria-label={labels.visibleColumns}
        align="end"
        className="max-h-(--available-height) w-64 max-w-[calc(100vw-2rem)] gap-1 overflow-y-auto p-3"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <Columns3 className="size-4 text-primary" />
            {labels.columns}
          </h2>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            iconOnly
            aria-label={labels.closeColumns}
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
            <Checkbox id={id + column.id} checked disabled aria-label={labels.alwaysVisible(column.label)} />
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
            {labels.visibleCount(visible.length + locked.length, columns.length)}
          </p>
          <Button type="button" variant="ghost" size="sm" onClick={() => onChange(defaults)}>
            {labels.reset}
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
  const labels = useUiLabels().dataTable;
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
          placeholder={filter?.kind === "text" ? (filter.placeholder ?? labels.contains) : labels.contains}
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
                {labels.basic}
              </TabsTrigger>
              <TabsTrigger className="flex-1" value="expression">
                {expression.label ?? labels.expression}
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
          <AlertTitle>{labels.filterFailedTitle}</AlertTitle>
          <AlertDescription>{labels.filterFailedDescription}</AlertDescription>
        </Alert>
      )}
      <DraftActions
        applying={applying}
        valid={valid}
        label={labels.applyFilters}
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
  const labels = useUiLabels().dataTable;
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
          <AlertTitle>{labels.sortUnavailableTitle}</AlertTitle>
          <AlertDescription>
            <Button type="button" variant="outline" onClick={model.retry}>
              {labels.retryAnalysis}
            </Button>
          </AlertDescription>
        </Alert>
      )}
      {model.state === "loading" && (
        <p role="status" className="text-xs text-muted-foreground">
          {labels.loadingSortFields}
        </p>
      )}
      <fieldset disabled={applying} className="min-w-0">
        <section aria-label={labels.advancedSorting} className="space-y-2">
          <p className="text-xs text-muted-foreground">{labels.sortHint}</p>
          {draft.length === 0 && (
            <p className="text-sm text-muted-foreground">{defaultSort?.description ?? labels.defaultOrder}</p>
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
                      <FormSelectTrigger aria-label={labels.sortField(number)}>
                        <SelectValue placeholder={labels.selectField} />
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
                    aria-label={labels.sortDirection(number, sort.desc)}
                    title={labels.sortDirectionTitle(sort.desc)}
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
                    aria-label={labels.removeSort(number)}
                    onClick={() => setDraft((previous) => previous.filter((item) => item.key !== sort.key))}
                  >
                    <X />
                  </Button>
                </div>
                {draft.length > 1 && (
                  <div className="flex items-center justify-end gap-1">
                    <span className="mr-auto text-xs text-muted-foreground">{labels.priority(number)}</span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      iconOnly
                      aria-label={labels.moveUp(number)}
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
                      aria-label={labels.moveDown(number)}
                      disabled={index === draft.length - 1}
                      onClick={() => setDraft((previous) => moveSort(previous, sort.key, 1))}
                    >
                      <ArrowDown />
                    </Button>
                  </div>
                )}
                {ready && !idSet.has(sort.id) && (
                  <p className="text-xs text-destructive" role="alert">
                    {sort.id ? labels.fieldUnavailable(sort.id) : labels.chooseSortable}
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
            {labels.addSort}
          </Button>
        </section>
      </fieldset>
      {failure && (
        <Alert variant="destructive">
          <AlertTitle>{labels.sortFailedTitle}</AlertTitle>
          <AlertDescription>{labels.sortFailedDescription}</AlertDescription>
        </Alert>
      )}
      <DraftActions
        applying={applying}
        valid={valid}
        label={labels.applySorting}
        cancel={onCancel}
        reset={() => {
          setDraft(initialSortDraft([], defaultSort));
          setFailure(false);
        }}
      />
    </form>
  );
}
