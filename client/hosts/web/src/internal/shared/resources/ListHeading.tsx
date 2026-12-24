import type { ReactNode } from "react";

export function ListHeading({
  title,
  description,
  headingLevel: Heading = "h1",
  action,
}: {
  title: string;
  description?: string | undefined;
  headingLevel?: "h1" | "h2";
  action?: ReactNode;
}) {
  return (
    <div className={action ? "flex flex-wrap items-start justify-between gap-3" : "space-y-2"}>
      <div className="space-y-2">
        <Heading className={Heading === "h1" ? "text-2xl font-semibold tracking-tight" : "font-semibold"}>
          {title}
        </Heading>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>
      {action}
    </div>
  );
}
