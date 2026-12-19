"use client";

import { ClipboardList } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Button } from "@taskmigo/ui/Button";

const frame = "flex min-h-72 flex-col items-center justify-center gap-3 rounded-lg border p-8 text-center";

/** A later page that no longer has rows. */
export function EmptyPage({ onPrevious, onFirst }: { onPrevious: () => void; onFirst: () => void }) {
  return (
    <div className={frame}>
      <ClipboardList className="size-9 text-muted-foreground" />
      <h2 className="font-semibold">This page is empty</h2>
      <p className="max-w-sm text-sm text-muted-foreground">
        The matching results may have changed. Return to a previous page without changing filters.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={onPrevious}>
          Previous
        </Button>
        <Button variant="outline" onClick={onFirst}>
          First page
        </Button>
      </div>
    </div>
  );
}

export function NoTickets({ failed, disabled, onClear }: { failed: boolean; disabled: boolean; onClear: () => void }) {
  return (
    <div className={frame}>
      <ClipboardList className="size-9 text-muted-foreground" />
      <h2 className="font-semibold">No tickets found</h2>
      <p className="max-w-sm text-sm text-muted-foreground">
        Try changing your filters or create a ticket to get started.
      </p>
      {failed && (
        <Alert variant="destructive">
          <AlertTitle>Unable to clear filters</AlertTitle>
          <AlertDescription>Your applied filters are unchanged. Try again.</AlertDescription>
        </Alert>
      )}
      <Button variant="outline" disabled={disabled} onClick={onClear}>
        Clear filters
      </Button>
    </div>
  );
}
