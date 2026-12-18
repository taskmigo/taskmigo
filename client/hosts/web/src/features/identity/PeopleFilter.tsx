"use client";

import { FormInput, FormSelectTrigger } from "@taskmigo/ui/Form";
import { Label } from "@taskmigo/ui/Label";
import { Select, SelectContent, SelectItem, SelectValue } from "@taskmigo/ui/Select";
import { useId, useState } from "react";
import { ExpressionFilter } from "#/features/shared/list/ExpressionFilter.tsx";
import { SearchPopover, type SearchPopoverProperties } from "#/features/shared/list/SearchPopover.tsx";
import { emptyFilter, filterCount, statuses, type PeopleFilter } from "./people-search-model.ts";

const statusItems = [
  { value: "", label: "Any status" },
  ...statuses.map((status) => ({ value: status, label: status })),
];

export function PeopleFilterPopover({
  applied,
  onApply,
  ...popup
}: SearchPopoverProperties & { applied: PeopleFilter; onApply: (filter: PeopleFilter) => Promise<void> }) {
  return (
    <SearchPopover {...popup} name="Filter" label="Filter people" count={filterCount(applied)}>
      <FilterDraft
        applied={applied}
        applying={popup.applying}
        onApply={onApply}
        onCancel={() => popup.onOpenChange(false)}
      />
    </SearchPopover>
  );
}

function FilterDraft({
  applied,
  applying,
  onApply,
  onCancel,
}: {
  applied: PeopleFilter;
  applying: boolean;
  onApply: (filter: PeopleFilter) => Promise<void>;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState(applied);
  const id = useId();

  const field = (name: "firstName" | "lastName" | "username", label: string) => (
    <div className="space-y-1">
      <Label htmlFor={id + name}>{label}</Label>
      <FormInput
        id={id + name}
        placeholder="Contains…"
        value={draft[name]}
        onChange={(event) => setDraft((previous) => ({ ...previous, [name]: event.target.value }))}
      />
    </div>
  );

  return (
    <ExpressionFilter
      context="identity.users.list"
      formLabel="People filters"
      mode={draft.mode}
      expression={applied.expression}
      placeholder={'object.status == "ACTIVE"'}
      applying={applying}
      onModeChange={(mode) => setDraft((previous) => ({ ...previous, mode }))}
      onApply={(expression) => onApply({ ...draft, expression })}
      onReset={() => setDraft((previous) => ({ ...emptyFilter, mode: previous.mode }))}
      onCancel={onCancel}
      basic={
        <>
          {field("firstName", "First name")}
          {field("lastName", "Last name")}
          {field("username", "Username")}
          <div className="space-y-1">
            <Label>Status</Label>
            <Select
              items={statusItems}
              value={draft.status}
              onValueChange={(value) => setDraft((previous) => ({ ...previous, status: value ?? "" }))}
            >
              <FormSelectTrigger aria-label="Status">
                <SelectValue />
              </FormSelectTrigger>
              <SelectContent>
                {statusItems.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </>
      }
    />
  );
}
