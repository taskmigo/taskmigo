import type { ReactNode } from "react";

/** Names the managed resource: its icon, resolved name, immutable key, lifecycle status and header action. */
export function IdentityHeader({
  icon,
  name,
  identifier,
  status,
  action,
}: {
  icon: ReactNode;
  name: string;
  identifier: string;
  status: ReactNode;
  action?: ReactNode;
}) {
  return (
    <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="flex min-w-0 items-center gap-3">
        {icon}
        <div className="min-w-0 space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight break-words">{name}</h1>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-sm break-all text-muted-foreground">{identifier}</span>
            {status}
          </div>
        </div>
      </div>
      {action}
    </header>
  );
}
