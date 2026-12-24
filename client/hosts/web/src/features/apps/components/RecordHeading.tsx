import type { ReactNode } from "react";
import { Icon, type IconName } from "../icons.ts";

function initials(name: string) {
  const parts = name.trim().split(/\s+/);

  return ((parts[0]?.[0] ?? "?") + (parts.length > 1 ? (parts.at(-1)?.[0] ?? "") : "")).toUpperCase();
}

/** The initials of a name. Decorative: the name itself is always next to it. */
export function Avatar({ name, className = "size-8 text-xs" }: { name: string; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-full bg-primary/10 font-semibold text-primary ${className}`}
    >
      {initials(name)}
    </span>
  );
}

/** The heading of a page about one record, or of a form. */
export function RecordHeading({
  title,
  avatar,
  icon,
  tile,
  children,
  actions,
}: {
  title: string;
  /** Shows the initials of this name. */
  avatar?: string | undefined;
  icon?: IconName | undefined;
  /** The icon of the record itself. */
  tile?: ReactNode;
  /** Shown below the title. */
  children?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-center gap-4 sm:gap-5">
      {avatar !== undefined && <Avatar name={avatar} className="size-16 text-xl" />}
      {icon && (
        <span
          aria-hidden="true"
          className="inline-flex size-16 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary"
        >
          <Icon name={icon} className="size-7" />
        </span>
      )}
      {tile}
      <div className="min-w-0 flex-1 basis-48">
        <h1 className="text-3xl font-bold tracking-tight break-words">{title}</h1>
        {children}
      </div>
      {actions}
    </header>
  );
}
