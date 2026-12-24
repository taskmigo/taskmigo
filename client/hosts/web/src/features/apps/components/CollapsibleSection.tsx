"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@taskmigo/ui/Card";
import { ChevronRight } from "lucide-react";
import { createContext, useContext, useEffect, useId, useState, type ReactNode } from "react";

const DeniedContext = createContext<() => void>(() => {});

/** Tells the section around a component that the user may not read its data. */
export function useDenied(denied: boolean) {
  const report = useContext(DeniedContext);

  useEffect(() => {
    if (denied) {
      report();
    }
  }, [denied, report]);
}

/**
 * A card that is closed at first. Its content is drawn, and its data read, only once it is open. When the server
 * refuses the data, the whole card disappears.
 */
export function CollapsibleSection({
  title,
  note,
  children,
}: {
  title: string;
  note?: string | undefined;
  children: ReactNode;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [denied, setDenied] = useState(false);
  const [report] = useState(() => () => setDenied(true));

  if (denied) {
    return;
  }

  return (
    <Card size="sm" role="region" aria-labelledby={id}>
      <CardHeader className={open ? "border-b" : undefined}>
        <CardTitle>
          <h2 id={id} className="text-base font-semibold">
            <button
              type="button"
              aria-expanded={open}
              aria-controls={`${id}-content`}
              className="flex w-full items-center gap-2 rounded-sm text-left"
              onClick={() => setOpen((current) => !current)}
            >
              <ChevronRight aria-hidden="true" className={`size-4 transition-transform ${open ? "rotate-90" : ""}`} />
              {title}
            </button>
          </h2>
        </CardTitle>
      </CardHeader>
      {open && (
        <CardContent id={`${id}-content`} className="space-y-3">
          {note !== undefined && <p className="text-sm text-muted-foreground">{note}</p>}
          <DeniedContext value={report}>{children}</DeniedContext>
        </CardContent>
      )}
    </Card>
  );
}
