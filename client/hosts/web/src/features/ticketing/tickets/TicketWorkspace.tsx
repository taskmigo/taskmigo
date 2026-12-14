import type { ReactNode } from "react";

export function TicketWorkspace({
  description,
  properties,
  editableDescription = false,
}: {
  description: ReactNode;
  properties: ReactNode;
  editableDescription?: boolean;
}) {
  const panel = "min-w-0 rounded-lg border bg-card p-4 text-card-foreground sm:p-5";

  return (
    <div className={description ? "grid gap-6 xl:grid-cols-3" : "space-y-6"}>
      <section
        aria-label="Ticket properties"
        className={
          description
            ? panel +
              " xl:sticky xl:top-20 xl:col-start-3 xl:row-start-1 xl:max-h-[calc(100dvh-6.5rem)] xl:self-start xl:overflow-y-auto"
            : panel
        }
      >
        <h2 className="mb-4 font-semibold">Properties</h2>
        {properties}
      </section>
      {description && (
        <section
          aria-label="Ticket description"
          className={(editableDescription ? "min-w-0" : panel) + " xl:col-span-2 xl:col-start-1 xl:row-start-1"}
        >
          {description}
        </section>
      )}
    </div>
  );
}

export function propertyGrid(hasDescription: boolean) {
  return hasDescription ? "grid gap-4 sm:grid-cols-2 xl:grid-cols-1" : "grid gap-4 sm:grid-cols-2 xl:grid-cols-3";
}
