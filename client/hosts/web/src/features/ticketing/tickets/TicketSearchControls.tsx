"use client";

import { FormInput, FormSelectTrigger } from "@taskmigo/ui/Form";
import { Label } from "@taskmigo/ui/Label";
import { Select, SelectContent, SelectItem, SelectValue } from "@taskmigo/ui/Select";
import type { TicketSortRule, TicketType } from "@taskmigo/protocol";
import { ExpressionFilter } from "#/features/shared/list/ExpressionFilter.tsx";
import { SearchPopover, type SearchPopoverProperties } from "#/features/shared/list/SearchPopover.tsx";
import { SortPopover } from "#/features/shared/list/SortPopover.tsx";
import { useId, useState } from "react";
import { TicketTypeBadge } from "#/features/ticketing/ticket-types/TicketTypeBadge.tsx";
import { emptyFilter, filterCount, type TicketFilter } from "./ticket-search-model";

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
    <SearchPopover {...popup} name="Filter" label="Filter tickets" count={filterCount(applied)}>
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
  const titleId = useId();
  const statusId = useId();

  const typeItems = [
    { value: "all", label: "All types" },
    ...types.map((type) => ({ value: type.id, label: type.name })),
  ];

  return (
    <ExpressionFilter
      context="tickets.list"
      formLabel="Ticket filters"
      mode={draft.mode}
      expression={applied.expression}
      placeholder={'object.status == "Open"'}
      applying={applying}
      onModeChange={(mode) => setDraft((previous) => ({ ...previous, mode }))}
      onApply={(expression) => onApply({ ...draft, expression })}
      onReset={() => setDraft((previous) => ({ ...emptyFilter, mode: previous.mode }))}
      onCancel={onCancel}
      basic={
        <>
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
        </>
      }
    />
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
    <SortPopover
      {...popup}
      context="tickets.list"
      label="Sort tickets"
      formLabel="Ticket sorting"
      applied={applied}
      defaultSort={{ field: "updatedAt", direction: "desc" }}
      defaultDescription="Default: Updated, newest first."
      onApply={onApply}
    />
  );
}
