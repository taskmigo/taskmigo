import type { ComponentProps } from "react";

import { Input } from "@taskmigo/shadcn/input";
import { SelectTrigger } from "@taskmigo/shadcn/select";
import { cn } from "cn";

import { type ButtonVariant, linkButtonVariants } from "../components/button";

// A minimum height also constrains select triggers whose data-size sets height independently.
const control = "h-9 min-h-9 px-3 text-sm pointer-coarse:min-h-11";

export function formLinkVariants(variant: ButtonVariant = "default", className?: string) {
  return linkButtonVariants(variant, cn(control, "gap-2", className));
}

export function FormInput({ className, ...properties }: ComponentProps<typeof Input>) {
  return (
    <Input className={cn(control, "border-x-input-boundary focus-visible:ring-ring", className)} {...properties} />
  );
}

type FormSelectProperties = Omit<ComponentProps<typeof SelectTrigger>, "size" | "className"> & {
  className?: string;
};

export function FormSelectTrigger({ className, ...properties }: FormSelectProperties) {
  return (
    <SelectTrigger
      className={cn(control, "w-full min-w-0 gap-2 border-x-input-boundary focus-visible:ring-ring", className)}
      {...properties}
    />
  );
}
