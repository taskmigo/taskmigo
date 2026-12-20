import type { ComponentProps } from "react";

/**
 * The primary working surface of a page: a bordered, rounded surface on the application canvas whose height follows
 * its content. It is the one card of a page, so it does not nest further cards.
 */
export function ContentCard({ className, ...properties }: ComponentProps<"section">) {
  return (
    <section
      data-slot="content-card"
      className={`min-w-0 rounded-lg border bg-background p-4 shadow-sm text-foreground md:p-6 lg:p-8${className ? ` ${className}` : ""}`}
      {...properties}
    />
  );
}
