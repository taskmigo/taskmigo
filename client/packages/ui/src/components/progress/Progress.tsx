"use client";

import { Progress as Primitive } from "@base-ui/react/progress";
import { cn } from "cn";

/** A labelled, determinate progress bar using the shared theme. */
export function Progress({
  className,
  ...properties
}: Omit<Primitive.Root.Props, "className"> & { className?: string }) {
  return (
    <Primitive.Root className={cn("w-full", className)} {...properties}>
      <Primitive.Track className="block h-1.5 w-full overflow-hidden rounded-full bg-muted">
        <Primitive.Indicator className="block h-full bg-primary motion-safe:transition-all" />
      </Primitive.Track>
    </Primitive.Root>
  );
}
