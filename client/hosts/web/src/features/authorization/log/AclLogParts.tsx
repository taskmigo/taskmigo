import type { AclLogEntry } from "@taskmigo/protocol";
import { useTranslations } from "next-intl";
import { PersonAvatar } from "#/features/identity/PersonParts.tsx";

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
