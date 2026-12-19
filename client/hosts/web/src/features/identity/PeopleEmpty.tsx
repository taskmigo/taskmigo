"use client";

import { Users } from "lucide-react";
import { Button } from "@taskmigo/ui/Button";

const frame = "flex min-h-48 flex-col items-center justify-center gap-3 rounded-lg border p-8 text-center";

/** A later page that no longer has rows, for example after a deletion. */
export function EmptyPage({ onPrevious, onFirst }: { onPrevious: () => void; onFirst: () => void }) {
  return (
    <div className={frame}>
      <Users className="size-9 text-muted-foreground" />
      <h2 className="font-semibold">This page is empty</h2>
      <p className="max-w-sm text-sm text-muted-foreground">This page has no people.</p>
      <div className="flex gap-2">
        <Button type="button" variant="outline" onClick={onPrevious}>
          Previous
        </Button>
        <Button type="button" variant="outline" onClick={onFirst}>
          First page
        </Button>
      </div>
    </div>
  );
}

export function NoMatches({ onClear }: { onClear: () => void }) {
  return (
    <div className={frame}>
      <Users className="size-9 text-muted-foreground" />
      <h2 className="font-semibold">No people found</h2>
      <p className="max-w-sm text-sm text-muted-foreground">No people match this filter.</p>
      <Button type="button" variant="outline" onClick={onClear}>
        Clear filters
      </Button>
    </div>
  );
}
