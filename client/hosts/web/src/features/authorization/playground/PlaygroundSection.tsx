import { Card, CardContent, CardHeader, CardTitle } from "@taskmigo/ui/Card";
import { useId, type ReactNode } from "react";

export function PlaygroundSection({
  title,
  note,
  actions,
  children,
}: {
  title: string;
  note?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const id = useId();

  return (
    <Card size="sm" role="region" aria-labelledby={id}>
      <CardHeader className="border-b">
        <CardTitle className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <h2 id={id} className="min-w-0 text-base font-semibold break-words">
            {title}
          </h2>
          {note && <span className="text-sm font-normal text-muted-foreground">{note}</span>}
          {actions && <div className="ml-auto flex flex-wrap items-center gap-2 font-normal">{actions}</div>}
        </CardTitle>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}
