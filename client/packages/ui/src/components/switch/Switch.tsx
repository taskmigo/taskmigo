"use client";

import { Switch as Primitive } from "@base-ui/react/switch";
import { cn } from "cn";

/** A labelled, keyboard-operable boolean setting using the shared theme. */
export function Switch({ className, ...properties }: Omit<Primitive.Root.Props, "className"> & { className?: string }) {
  return (
    <Primitive.Root
      className={cn(
        "group inline-flex size-11 shrink-0 cursor-pointer items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 data-disabled:cursor-not-allowed data-disabled:opacity-50",
        className,
      )}
      {...properties}
    >
      <span className="pointer-events-none flex h-6 w-11 items-center rounded-full border border-transparent bg-input p-0.5 transition-colors group-data-checked:bg-primary">
        <Primitive.Thumb className="block size-4 shrink-0 rounded-full bg-background shadow-sm transition-transform data-checked:translate-x-5" />
      </span>
    </Primitive.Root>
  );
}
