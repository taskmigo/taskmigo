"use client";

import { Tabs as Primitive } from "@base-ui/react/tabs";
import { cn } from "cn";

export const Tabs = Primitive.Root;

export function TabsList({
  className,
  appearance = "underline",
  ...properties
}: Omit<Primitive.List.Props, "className"> & { className?: string; appearance?: "underline" | "segmented" }) {
  return (
    <Primitive.List
      data-appearance={appearance}
      className={cn(
        "group/tabs-list flex",
        appearance === "segmented" ? "gap-1 rounded-lg bg-muted p-1" : "gap-4 border-b",
        className,
      )}
      {...properties}
    />
  );
}

export function TabsTrigger({
  className,
  ...properties
}: Omit<Primitive.Tab.Props, "className"> & { className?: string }) {
  return (
    <Primitive.Tab
      className={cn(
        "min-h-11 border-b-2 border-transparent px-3 text-sm font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring data-active:border-primary data-active:text-foreground disabled:opacity-50",
        "group-data-[appearance=segmented]/tabs-list:min-h-8 group-data-[appearance=segmented]/tabs-list:rounded-md group-data-[appearance=segmented]/tabs-list:border-0 group-data-[appearance=segmented]/tabs-list:data-active:bg-background group-data-[appearance=segmented]/tabs-list:data-active:text-primary group-data-[appearance=segmented]/tabs-list:data-active:shadow-xs pointer-coarse:group-data-[appearance=segmented]/tabs-list:min-h-11",
        className,
      )}
      {...properties}
    />
  );
}

export function TabsContent({
  className,
  ...properties
}: Omit<Primitive.Panel.Props, "className"> & { className?: string }) {
  return (
    <Primitive.Panel
      className={cn("min-w-0 pt-6 outline-none focus-visible:ring-2 focus-visible:ring-ring", className)}
      {...properties}
    />
  );
}
