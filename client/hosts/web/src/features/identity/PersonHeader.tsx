"use client";

import type { userDetailEnvelope } from "@taskmigo/protocol";
import { formLinkVariants } from "@taskmigo/ui/Form";
import { Pencil } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import type { z } from "zod";
import { Section } from "#/features/shared/Section.tsx";
import { editPersonPath } from "#/routes.ts";
import { AccessList } from "./AccessList.tsx";
import { PersonAvatar, StatusBadge } from "./PersonParts.tsx";

type PersonDetails = z.infer<typeof userDetailEnvelope>["data"];

/** Who the page is about, and the way to edit them. A retained person cannot be edited. */
export function PersonHeader({ person }: { person: PersonDetails }) {
  const t = useTranslations("people.detail");

  return (
    <header className="flex flex-wrap items-center gap-4 sm:gap-5">
      <PersonAvatar person={person} className="size-16 shrink-0 text-xl" />
      <div className="min-w-0 flex-1 basis-48">
        <h1 className="text-3xl font-bold tracking-tight break-words">{person.displayName ?? "—"}</h1>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
          <p className="font-mono text-sm break-words text-muted-foreground">{person.username ?? "—"}</p>
          <StatusBadge status={person.status} />
        </div>
      </div>
      {person.id && person.status !== "RETAINED" && (
        <Link href={editPersonPath(person.id)} className={formLinkVariants("outline") + " w-full sm:w-auto"}>
          <Pencil />
          {t("edit")}
        </Link>
      )}
    </header>
  );
}

/** The Groups and Roles of a person, and where each inherited one comes from. */
export function PersonAccess({ person, title }: { person: PersonDetails; title: string }) {
  return (
    <Section title={title}>
      <AccessList
        groups={{ assigned: person.groups?.assigned ?? [], inherited: person.groups?.inherited ?? [] }}
        roles={{ assigned: person.roles?.assigned ?? [], inherited: person.roles?.inherited ?? [] }}
      />
    </Section>
  );
}
