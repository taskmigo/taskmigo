import type { AclLogEntry } from "@taskmigo/protocol";
import { useFormatter, useTranslations } from "next-intl";
import { PersonAvatar } from "#/features/identity/PersonParts.tsx";

const moment = {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
} as const;

// Rows load in the browser, so the server never renders a time in its own zone.
const { timeZone } = new Intl.DateTimeFormat().resolvedOptions();

/** A time of day where the viewer is. */
export function Moment({ at }: { at: string }) {
  const format = useFormatter();

  return (
    <time dateTime={at} className="whitespace-nowrap tabular-nums">
      {format.dateTime(new Date(at), { ...moment, timeZone })}
    </time>
  );
}

/** The method and path of a request. */
export function Api({ entry }: { entry: AclLogEntry }) {
  return (
    <span className="font-mono text-sm break-all">
      <span className="text-muted-foreground">{entry.method}</span> {entry.path}
    </span>
  );
}

/** Who sent a request. The names of a User who was deleted for good are gone. */
export function useActorName() {
  const t = useTranslations("aclLog");

  return ({ actorName, actorUsername }: AclLogEntry) => actorName || actorUsername || t("erasedUser");
}

export function Actor({ entry }: { entry: AclLogEntry }) {
  const name = useActorName()(entry);

  return (
    <span className="flex items-center gap-3">
      <PersonAvatar person={{ displayName: name }} />
      {name}
    </span>
  );
}
