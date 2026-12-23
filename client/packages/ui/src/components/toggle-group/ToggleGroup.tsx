"use client";

import { Toggle } from "@base-ui/react/toggle";
import { ToggleGroup as Primitive } from "@base-ui/react/toggle-group";
import { cn } from "cn";

/** A segmented choice between a few views of the same content; exactly one item stays pressed. */
export function ToggleGroup<Value extends string>({
  value,
  onValueChange,
  className,
  ...properties
}: Omit<Primitive.Props<Value>, "className" | "value" | "onValueChange" | "multiple"> & {
  value: Value;
  onValueChange: (value: Value) => void;
  className?: string;
}) {
  return (
    <Primitive
      value={[value]}
      onValueChange={([next]) => {
        if (next !== undefined) {
          onValueChange(next);
        }
      }}
      className={cn("flex w-full gap-1 rounded-lg bg-muted p-1", className)}
      {...properties}
    />
  );
}

export function ToggleGroupItem<Value extends string>({
  className,
  ...properties
}: Omit<Toggle.Props<Value>, "className"> & { className?: string }) {
  return (
    <Toggle
      className={cn(
        "min-h-7 min-w-0 flex-1 rounded-md px-2 text-xs font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring data-pressed:bg-background data-pressed:text-foreground data-pressed:shadow-xs pointer-coarse:min-h-11",
        className,
      )}
      {...properties}
    />
  );
}
