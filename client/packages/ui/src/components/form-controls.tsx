import type { ComponentProps } from "react";

import { Button, buttonVariants } from "@taskmigo/shadcn/button";
import { Input } from "@taskmigo/shadcn/input";
import { SelectTrigger } from "@taskmigo/shadcn/select";
import { cn } from "cn";

// A minimum height also constrains select triggers whose data-size sets height independently.
const control = "h-9 min-h-11 rounded-md px-3 text-sm lg:min-h-9 lg:pointer-coarse:min-h-11";

type ButtonVariant = NonNullable<ComponentProps<typeof Button>["variant"]>;
type ButtonSize = NonNullable<ComponentProps<typeof Button>["size"]>;

/** Style semantic links with Shadcn variants, without rendering a button role on an anchor. */
export function linkButtonVariants(
  variant: ButtonVariant = "default",
  className?: string,
  size: ButtonSize = "default",
) {
  return cn(buttonVariants({ variant, size }), className);
}

export function formLinkVariants(variant: ButtonVariant = "default", className?: string) {
  return linkButtonVariants(variant, cn(control, "gap-2", className));
}

export function FormInput({ className, ...properties }: ComponentProps<typeof Input>) {
  return <Input className={cn(control, className)} {...properties} />;
}

type FormSelectProperties = Omit<ComponentProps<typeof SelectTrigger>, "size" | "className"> & {
  className?: string;
};

export function FormSelectTrigger({ className, ...properties }: FormSelectProperties) {
  return <SelectTrigger className={cn(control, "w-full min-w-0 gap-2", className)} {...properties} />;
}

type FormButtonProperties = Omit<ComponentProps<typeof Button>, "size" | "className"> & {
  className?: string;
};

export function FormButton({ className, ...properties }: FormButtonProperties) {
  return <Button className={cn(control, "gap-2", className)} {...properties} />;
}

/** Native selection preserves required-field validation, optional clearing and form submission. */
export function FormNativeSelect({ className, ...properties }: ComponentProps<"select">) {
  const appearance =
    "w-full min-w-0 border border-input bg-transparent shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive dark:bg-input/30";
  return <select data-slot="native-select" className={cn(control, appearance, className)} {...properties} />;
}
