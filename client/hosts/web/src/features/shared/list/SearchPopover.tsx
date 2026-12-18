"use client";

import { Button } from "@taskmigo/ui/Button";
import { Popover, PopoverContent, PopoverTrigger } from "@taskmigo/ui/Popover";
import { ArrowDownUp, ListFilter, X } from "lucide-react";
import type { ReactNode } from "react";

export type SearchPopoverProperties = {
  open: boolean;
  applying: boolean;
  onOpenChange: (open: boolean) => void;
};

export function SearchPopover({
  open,
  applying,
  onOpenChange,
  name,
  label,
  count,
  children,
}: SearchPopoverProperties & { name: "Filter" | "Sort"; label: string; count: number; children: ReactNode }) {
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
        aria-label={label}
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

export function DraftActions({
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
