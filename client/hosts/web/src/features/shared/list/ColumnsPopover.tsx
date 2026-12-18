"use client";

import { Button } from "@taskmigo/ui/Button";
import { Checkbox } from "@taskmigo/ui/Checkbox";
import { Label } from "@taskmigo/ui/Label";
import { Popover, PopoverContent, PopoverTrigger } from "@taskmigo/ui/Popover";
import { Columns3, Lock, X } from "lucide-react";
import { useId } from "react";
import type { ColumnsModel } from "./use-columns.ts";

export function ColumnsPopover<C extends string>({
  locked,
  columns,
  defaults = columns,
  model,
  open,
  disabled,
  onOpenChange,
}: {
  /** The always visible first column. */
  locked: string;
  columns: readonly C[];
  /** Columns shown before the viewer chooses; Reset restores them. */
  defaults?: readonly C[];
  model: ColumnsModel<C>;
  open: boolean;
  disabled: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const id = useId();
  const shown = new Set<string>(model.visible);

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant={open || model.visible.length !== defaults.length ? "secondary" : "outline"}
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
        <Label
          htmlFor={id + "-locked"}
          className="min-h-8 gap-2 rounded-md text-muted-foreground pointer-coarse:min-h-11"
        >
          <Checkbox id={id + "-locked"} checked disabled aria-label={locked + " (always visible)"} />
          <span>{locked}</span>
          <span className="ml-auto flex w-8 shrink-0 items-center justify-center pointer-coarse:w-11">
            <Lock className="size-3.5" aria-hidden="true" />
          </span>
        </Label>
        {columns.map((column) => (
          <Label
            key={column}
            htmlFor={id + column}
            className="min-h-8 cursor-pointer gap-2 rounded-md hover:bg-accent pointer-coarse:min-h-11"
          >
            <Checkbox
              id={id + column}
              checked={shown.has(column)}
              onCheckedChange={(checked) =>
                model.update(columns.filter((name) => (name === column ? checked : shown.has(name))))
              }
            />
            <span>{column}</span>
          </Label>
        ))}
        <div className="mt-1 flex items-center justify-between gap-2 border-t pt-1">
          <p className="text-xs text-muted-foreground">
            {model.visible.length + 1} of {columns.length + 1} visible
          </p>
          <Button type="button" variant="ghost" size="sm" onClick={() => model.update(defaults)}>
            Reset
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
