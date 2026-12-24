import type { ReactNode } from "react";

/** One read-only value on a details page. */
export function DetailField({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className={wide ? "min-w-0 sm:col-span-2" : "min-w-0"}>
      <dt className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{label}</dt>
      <dd className="mt-1.5 text-base font-medium break-words text-foreground">{children}</dd>
    </div>
  );
}
