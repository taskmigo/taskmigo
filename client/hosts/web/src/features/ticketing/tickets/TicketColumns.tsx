"use client";

import { Button, Checkbox, Label, Popover, PopoverContent, PopoverTrigger } from "@taskmigo/ui";
import { Columns3, Lock, X } from "lucide-react";
import { useId, useState, useSyncExternalStore } from "react";

const columnNames = ["Status", "Type", "Updated"] as const;
type OptionalColumn = (typeof columnNames)[number];
const defaultSnapshot = JSON.stringify(columnNames);
const changeEvent = "taskmigo:ticket-columns";

function subscribe(notify: () => void) {
  globalThis.addEventListener("storage", notify);
  globalThis.addEventListener(changeEvent, notify);

  return () => {
    globalThis.removeEventListener("storage", notify);
    globalThis.removeEventListener(changeEvent, notify);
  };
}

function readSnapshot(key: string) {
  try {
    return globalThis.localStorage.getItem(key) ?? defaultSnapshot;
  } catch {
    return defaultSnapshot;
  }
}

function decode(snapshot: string): OptionalColumn[] {
  try {
    const value: unknown = JSON.parse(snapshot);
    if (Array.isArray(value)) {
      return columnNames.filter((column) => value.includes(column));
    }
  } catch {
    // Corrupt or obsolete preferences restore the default columns.
  }

  return [...columnNames];
}

export function useTicketColumns(userId: string) {
  const key = "taskmigo:ticket-columns:v1:" + userId;

  const snapshot = useSyncExternalStore(
    subscribe,
    () => readSnapshot(key),
    () => defaultSnapshot,
  );

  const [fallback, setFallback] = useState<string>();
  const visible = decode(fallback ?? snapshot);

  function update(next: readonly OptionalColumn[]) {
    const value = JSON.stringify(next);
    try {
      globalThis.localStorage.setItem(key, value);
      setFallback(undefined);
      globalThis.dispatchEvent(new Event(changeEvent));
    } catch {
      setFallback(value);
    }
  }

  return { visible, update };
}

export function TicketColumns({
  model,
  open,
  disabled,
  onOpenChange,
}: {
  model: ReturnType<typeof useTicketColumns>;
  open: boolean;
  disabled: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const id = useId();

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant={open || model.visible.length !== columnNames.length ? "secondary" : "outline"}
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
          htmlFor={id + "-title"}
          className="min-h-8 gap-2 rounded-md text-muted-foreground pointer-coarse:min-h-11"
        >
          <Checkbox id={id + "-title"} checked disabled aria-label="Title (always visible)" />
          <span>Title</span>
          <span className="ml-auto flex w-8 shrink-0 items-center justify-center pointer-coarse:w-11">
            <Lock className="size-3.5" aria-hidden="true" />
          </span>
        </Label>
        {columnNames.map((column) => (
          <Label
            key={column}
            htmlFor={id + column}
            className="min-h-8 cursor-pointer gap-2 rounded-md hover:bg-accent pointer-coarse:min-h-11"
          >
            <Checkbox
              id={id + column}
              checked={model.visible.includes(column)}
              onCheckedChange={(checked) =>
                model.update(columnNames.filter((name) => (name === column ? checked : model.visible.includes(name))))
              }
            />
            <span>{column}</span>
          </Label>
        ))}
        <div className="mt-1 flex items-center justify-between gap-2 border-t pt-1">
          <p className="text-xs text-muted-foreground">{model.visible.length + 1} of 4 visible</p>
          <Button type="button" variant="ghost" size="sm" onClick={() => model.update(columnNames)}>
            Reset
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
