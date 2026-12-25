"use client";

import { useLocalTime, type Precision } from "./use-time-zone.ts";

/** A date and time in the account's time zone, with the offset that applied at that instant. */
export function Instant({ at, precise = false }: { at: string; precise?: Precision }) {
  const local = useLocalTime();
  if (!local) {
    return <Placeholder className="w-40" />;
  }
  const instant = new Date(at);

  return (
    // Table cells never wrap, so a narrow table would cut the offset off.
    <time dateTime={at} className="whitespace-normal tabular-nums">
      <span className="whitespace-nowrap">{local.time(instant, precise)}</span>{" "}
      <span className="whitespace-nowrap text-muted-foreground">{local.offset(instant)}</span>
    </time>
  );
}

/** An instant that may not have happened yet. */
export function OptionalInstant({ at }: { at: string | null | undefined }) {
  return at ? <Instant at={at} /> : "—";
}

/** Only the date of an instant, as it was in the account's time zone. */
export function InstantDate({ at }: { at: string }) {
  const local = useLocalTime();

  return local ? <time dateTime={at}>{local.date(new Date(at))}</time> : <Placeholder className="w-20" />;
}

/** A Skeleton is a div, which must not be inside a paragraph as a time can be. */
function Placeholder({ className }: { className: string }) {
  return (
    <span
      aria-hidden="true"
      className={"inline-block h-4 max-w-full animate-pulse rounded-md bg-muted align-middle " + className}
    />
  );
}
