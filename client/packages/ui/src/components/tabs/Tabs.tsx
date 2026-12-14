"use client";

import { Tabs as Primitive } from "@base-ui/react/tabs";
import { cn } from "cn";

export const Tabs = Primitive.Root;

export function TabsList({
  className,
  ...properties
}: Omit<Primitive.List.Props, "className"> & { className?: string }) {
  return <Primitive.List className={cn("flex gap-4 border-b", className)} {...properties} />;
}

export function TabsTrigger({
  className,
  ...properties
}: Omit<Primitive.Tab.Props, "className"> & { className?: string }) {
  return (
    <Primitive.Tab
      className={cn(
        "min-h-11 border-b-2 border-transparent px-3 text-sm font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring data-active:border-primary data-active:text-foreground disabled:opacity-50",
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
