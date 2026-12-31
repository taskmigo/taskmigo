"use client";

import { createColumnHelper } from "@tanstack/react-table";
import type { DirectoryProject } from "@taskmigo/protocol";
import { useSDK } from "@taskmigo/sdk-react";
import { Badge } from "@taskmigo/ui/Badge";
import type { DataTableFeatures } from "@taskmigo/ui/DataTable";
import { FolderKanban } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { Choice } from "./DirectoryFilters.tsx";
import { DirectoryList } from "./DirectoryList.tsx";
import { DirectorySourceBadge } from "./DirectorySourceBadge.tsx";
import { all, chosenSource, sourceLabel, type DirectoryView } from "./directory-view.ts";

const columnHelper = createColumnHelper<DataTableFeatures, DirectoryProject>();

function Name({ project }: { project: DirectoryProject }) {
  const t = useTranslations("directory");

  return (
    <span className="flex min-w-0 flex-wrap items-center gap-2">
      <span className="min-w-0">
        <span className="block font-medium wrap-anywhere whitespace-normal">{project.name}</span>
        <span className="block truncate text-xs text-muted-foreground">{project.key}</span>
      </span>
      {project.archived && <Badge variant="outline">{t("archived")}</Badge>}
    </span>
  );
}

function Participants({ project }: { project: DirectoryProject }) {
  const t = useTranslations("directory");

  return (
    <span className="flex flex-wrap gap-1 whitespace-normal">
      {project.organizations.map(({ organization, role }) => (
        <DirectorySourceBadge key={organization.id} source={organization} detail={t(`roles.${role}`)} />
      ))}
    </span>
  );
}

export function DirectoryProjects({ organizationId, includeDescendants, sources }: DirectoryView) {
  const t = useTranslations("directory");
  const sdk = useSDK();
  const [chosen, setChosen] = useState(all);
  const source = chosenSource(chosen, { organizationId, includeDescendants, sources });

  const columns = useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor("name", {
          header: t("project"),
          enableSorting: false,
          cell: ({ row }) => <Name project={row.original} />,
        }),
        columnHelper.accessor("organizations", {
          header: t("organizations"),
          enableSorting: false,
          cell: ({ row }) => <Participants project={row.original} />,
        }),
      ]),
    [t],
  );

  return (
    <DirectoryList
      scope={["projects", organizationId, String(includeDescendants)]}
      queryKey={[source]}
      read={async (page, pageSize, search, signal) =>
        unwrapSdkResult(
          await sdk.organizationDirectory.projects(
            {
              page,
              pageSize,
              includeDescendants,
              ...(search && { search }),
              ...(source !== all && { sourceOrganizationId: source }),
              accessScope: { organizationId },
            },
            { signal },
          ),
        )
      }
      columns={columns}
      card={(project) => (
        <>
          <Name project={project} />
          <Participants project={project} />
        </>
      )}
      searchLabel={t("searchProjects")}
      subject={t("projectsSubject")}
      emptyText={t("emptyProjects")}
      emptySearchText={t("noMatch")}
      narrowed={source !== all}
      icon={FolderKanban}
      filters={(firstPage) => (
        <Choice
          label={t("source")}
          value={source}
          options={[
            { value: all, label: t("allSources") },
            ...sources.map((item) => ({ value: item.id, label: sourceLabel(item, t("archived")) })),
          ]}
          onChange={(value) => {
            setChosen(value);
            firstPage();
          }}
        />
      )}
    />
  );
}
