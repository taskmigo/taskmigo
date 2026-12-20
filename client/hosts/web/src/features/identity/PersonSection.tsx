import { Card, CardContent, CardHeader, CardTitle } from "@taskmigo/ui/Card";
import type { ReactNode } from "react";

/** A framed section with a ruled header, so the page reads as distinct blocks rather than loose text. */
export function PersonSection({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <Card size="sm" role="region" aria-labelledby={id}>
      <CardHeader className="border-b">
        <CardTitle>
          <h2 id={id} className="text-base font-semibold">
            {title}
          </h2>
        </CardTitle>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}
