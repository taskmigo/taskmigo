"use client";

import { createColumnHelper } from "@tanstack/react-table";
import { relationshipType, type DirectoryPerson, type DirectoryRelationship } from "@taskmigo/protocol";
import { useSDK } from "@taskmigo/sdk-react";
import { Badge } from "@taskmigo/ui/Badge";
import type { DataTableFeatures } from "@taskmigo/ui/DataTable";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { PersonAvatar } from "#/features/identity/PersonParts.tsx";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { Choice } from "./DirectoryFilters.tsx";
import { DirectoryList } from "./DirectoryList.tsx";
import { DirectorySourceBadge } from "./DirectorySourceBadge.tsx";
import { all, chosenSource, type DirectoryView } from "./directory-view.ts";

const columnHelper = createColumnHelper<DataTableFeatures, DirectoryPerson>();

function Name({ person }: { person: DirectoryPerson }) {
  return (
    <span className="flex min-w-0 items-center gap-3">
      <PersonAvatar person={person} />
      <span className="min-w-0">
        <span className="block truncate font-medium">{person.displayName}</span>
        <span className="block truncate text-xs text-muted-foreground">{person.username}</span>
      </span>
    </span>
  );
}

function Affiliation({ person }: { person: DirectoryPerson }) {
  const t = useTranslations("directory");

  return <Badge variant={person.direct ? "default" : "outline"}>{t(person.direct ? "direct" : "indirect")}</Badge>;
}

/** One relationship with the Organizations or the Project that it comes from. */
function Relationship({ relationship }: { relationship: DirectoryRelationship }) {
  const t = useTranslations("directory");

  return (
    <li className="flex flex-wrap items-center gap-1">
      <span>{t(`relationships.${relationship.type}`)}</span>
      {relationship.project && <DirectorySourceBadge source={relationship.project} />}
      {relationship.organizations.map((source) => (
        <DirectorySourceBadge
          key={source.id}
          source={source}
          detail={relationship.represents.some(({ id }) => id === source.id) ? t("represented") : undefined}
        />
      ))}
    </li>
  );
}

function Relationships({ person }: { person: DirectoryPerson }) {
  return (
    <ul className="space-y-1 whitespace-normal">
      {person.relationships.map((relationship) => (
        <Relationship
          key={`${relationship.type}:${relationship.project?.id ?? relationship.organizations[0]?.id}`}
          relationship={relationship}
        />
      ))}
    </ul>
  );
}

export function DirectoryPeople({ organizationId, includeDescendants, sources }: DirectoryView) {
  const t = useTranslations("directory");
  const sdk = useSDK();
  const [chosen, setChosen] = useState(all);
  const [relationship, setRelationship] = useState(all);
  const source = chosenSource(chosen, sources);
  const type = relationshipType.safeParse(relationship).data;

  const columns = useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor("displayName", {
          header: t("person"),
          enableSorting: false,
          cell: ({ row }) => <Name person={row.original} />,
        }),
        columnHelper.accessor("direct", {
          header: t("affiliation"),
          enableSorting: false,
          cell: ({ row }) => <Affiliation person={row.original} />,
        }),
        columnHelper.accessor("relationships", {
          header: t("relationshipsColumn"),
          enableSorting: false,
          cell: ({ row }) => <Relationships person={row.original} />,
        }),
      ]),
    [t],
  );

  return (
    <DirectoryList
      scope={["people", organizationId, String(includeDescendants)]}
      queryKey={[source, relationship]}
      read={async (page, pageSize, search, signal) =>
        unwrapSdkResult(
          await sdk.organizationDirectory.people(
            {
              page,
              pageSize,
              includeDescendants,
              ...(search && { search }),
              ...(source !== all && { sourceOrganizationId: source }),
              ...(type && { relationship: type }),
              accessScope: { organizationId },
            },
            { signal },
          ),
        )
      }
      columns={columns}
      card={(person) => (
        <>
          <Name person={person} />
          <Affiliation person={person} />
          <Relationships person={person} />
        </>
      )}
      searchLabel={t("searchPeople")}
      subject={t("peopleSubject")}
      emptyText={t("emptyPeople")}
      emptySearchText={t("noMatch")}
      narrowed={source !== all || relationship !== all}
      filters={(firstPage) => (
        <>
          <Choice
            label={t("source")}
            value={source}
            options={[
              { value: all, label: t("allSources") },
              ...sources.map(({ id, name }) => ({ value: id, label: name })),
            ]}
            onChange={(value) => {
              setChosen(value);
              firstPage();
            }}
          />
          <Choice
            label={t("relationship")}
            value={relationship}
            options={[
              { value: all, label: t("allRelationships") },
              ...relationshipType.options.map((value) => ({ value, label: t(`relationships.${value}`) })),
            ]}
            onChange={(value) => {
              setRelationship(value);
              firstPage();
            }}
          />
        </>
      )}
    />
  );
}
