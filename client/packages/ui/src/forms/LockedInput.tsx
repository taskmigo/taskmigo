import type { ComponentProps } from "react";
import { cn } from "cn";
import { Lock } from "lucide-react";

import { FormInput } from "./FormInput";

/** A value that can be read, focused and copied but never edited, such as an immutable key. */
export function LockedInput({ className, ...properties }: Omit<ComponentProps<typeof FormInput>, "readOnly">) {
  return (
    <div className="relative min-w-0">
      <FormInput
        {...properties}
        readOnly
        className={cn("border-border bg-muted/50 pr-9 text-muted-foreground shadow-none dark:bg-muted/50", className)}
      />
      <Lock
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 right-3 size-3.5 -translate-y-1/2 text-muted-foreground"
      />
    </div>
  );
}
