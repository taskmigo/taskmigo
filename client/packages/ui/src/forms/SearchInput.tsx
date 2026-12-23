import type { ComponentProps } from "react";
import { cn } from "cn";
import { Search } from "lucide-react";

import { FormInput } from "./FormInput";

/** The search box of a list, with its icon inside the field. */
export function SearchInput({ className, ...properties }: Omit<ComponentProps<typeof FormInput>, "type">) {
  return (
    <div className="relative min-w-0">
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
      />
      <FormInput type="search" className={cn("pl-9", className)} {...properties} />
    </div>
  );
}
