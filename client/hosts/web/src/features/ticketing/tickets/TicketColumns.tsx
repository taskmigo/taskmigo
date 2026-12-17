"use client";

import { ColumnsPopover } from "#/features/shared/list/ColumnsPopover.tsx";
import { useColumns, type ColumnsModel } from "#/features/shared/list/use-columns.ts";

const columnNames = ["Status", "Type", "Updated"] as const;
type OptionalColumn = (typeof columnNames)[number];

export function useTicketColumns(userId: string) {
  return useColumns<OptionalColumn>("taskmigo:ticket-columns:v1:" + userId, columnNames, columnNames);
}

export function TicketColumns({
  model,
  open,
  disabled,
  onOpenChange,
}: {
  model: ColumnsModel<OptionalColumn>;
  open: boolean;
  disabled: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <ColumnsPopover
      locked="Title"
      columns={columnNames}
      model={model}
      open={open}
      disabled={disabled}
      onOpenChange={onOpenChange}
    />
  );
}
