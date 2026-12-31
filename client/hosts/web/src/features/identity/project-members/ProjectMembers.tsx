"use client";

import type { ProjectMemberSummary } from "@taskmigo/protocol";
import { useSDK } from "@taskmigo/sdk-react";
import { createColumnHelper, type PaginationState } from "@tanstack/react-table";
import { Badge } from "@taskmigo/ui/Badge";
import { Button } from "@taskmigo/ui/Button";
import { DataTable, type DataTableFeatures } from "@taskmigo/ui/DataTable";
import { useDialogs } from "@taskmigo/ui/Dialogs";
import { SearchInput } from "@taskmigo/ui/Form";
import { Plus, UsersRound } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { changeActions } from "#/features/shared/ui-access/actions.ts";
import { useShown } from "#/internal/shared/ui-access/ui-access-context.ts";
import { useWorkPath } from "#/internal/runtime/organization/work-organization.ts";
import { ListHeading } from "#/internal/shared/resources/ListHeading.tsx";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
import { useSearchQuery } from "#/internal/shared/resources/use-search-query.ts";
import { projectMemberPath } from "#/routes.ts";
import { AssignmentPicker } from "../AssignmentPicker.tsx";
import { FindPersonDialog } from "../organization-access/FindPersonDialog.tsx";
import { EmptyPage } from "../PeopleEmpty.tsx";
import { PersonAvatar } from "../PersonParts.tsx";
import { useProjectPlace } from "./project-place.ts";

const columnHelper = createColumnHelper<DataTableFeatures, ProjectMemberSummary>();

const membershipLabels = { CURRENT: "member", UPCOMING: "upcoming", ENDED: "former" } as const;

function Membership({ person }: { person: ProjectMemberSummary }) {
  const t = useTranslations("affiliations");

  return person.membership ? (
    <Badge variant={person.membership === "CURRENT" ? "default" : "secondary"}>
      {t(`membershipStates.${membershipLabels[person.membership]}`)}
    </Badge>
  ) : (
    "—"
  );
}

/** The Organizations that the person represents today. */
function Represents({ person }: { person: ProjectMemberSummary }) {
  const format = useFormatter();

  return person.represents.length > 0 ? (
    <span className="block max-w-sm wrap-anywhere whitespace-normal">
      {format.list(
        person.represents.map((organization) => organization.name),
        { type: "unit" },
      )}
    </span>
  ) : (
    "—"
  );
}

function PersonCell({ person }: { person: ProjectMemberSummary }) {
  const workPath = useWorkPath();

  return (
    <span className="flex min-w-0 items-center gap-3">
      <PersonAvatar person={person} />
      <span className="min-w-0">
        <Link
          href={workPath(projectMemberPath(person.userId))}
          className="block truncate rounded-sm font-medium hover:underline focus-visible:underline"
        >
          {person.displayName}
        </Link>
        <span className="block truncate text-xs text-muted-foreground">{person.username}</span>
      </span>
    </span>
  );
}

/** Everybody with a membership record in the Project. Access alone does not list a person. */
export function ProjectMembers({ mayFindPeople }: { mayFindPeople: boolean }) {
  const t = useTranslations("projectMembers");
  const live = useTranslations("liveSearch");
  const sdk = useSDK();
  const errorText = useErrorText();
  const router = useRouter();
  const workPath = useWorkPath();
  const { open } = useDialogs();
  const { organizationId, projectId, readOnly } = useProjectPlace();
  const accessScope = { organizationId, projectId };
  const mayChange = useShown(changeActions.changeProjectMembers);
  const [search, setSearch] = useState("");
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 20 });

  const {
    term: wanted,
    data,
    outdated,
    searching,
    error,
    retry,
  } = useSearchQuery({
    queryKey: ["project-members", "list", projectId, pagination.pageSize],
    search,
    page: pagination.pageIndex + 1,
    read: async (term, signal) =>
      unwrapSdkResult(
        await sdk.projectMembers.list(
          {
            page: pagination.pageIndex + 1,
            pageSize: pagination.pageSize,
            ...(term && { search: term }),
            accessScope,
          },
          { signal },
        ),
      ),
  });

  const columns = useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor("displayName", {
          header: t("person"),
          cell: ({ row }) => <PersonCell person={row.original} />,
        }),
        columnHelper.accessor("membership", {
          header: t("membership"),
          enableSorting: false,
          cell: ({ row }) => <Membership person={row.original} />,
        }),
        columnHelper.accessor("represents", {
          header: t("represents"),
          enableSorting: false,
          cell: ({ row }) => <Represents person={row.original} />,
        }),
      ]),
    [t],
  );

  const firstPage = () => setPagination((previous) => ({ ...previous, pageIndex: 0 }));

  async function pick() {
    const picked = await open(AssignmentPicker, {
      kind: "people",
      single: true,
      description: t("pick"),
      selected: [],
    });

    return picked?.[0]?.id;
  }

  const find = async (username: string) =>
    unwrapSdkResult(await sdk.projectMembers.lookup({ username, accessScope })).data.userId;

  async function add() {
    const id = mayFindPeople ? await pick() : await open(FindPersonDialog, { find });

    if (id) {
      router.push(workPath(projectMemberPath(id)));
    }
  }

  return (
    <section className="space-y-4">
      <ListHeading
        title={t("title")}
        description={t("subtitle")}
        action={
          mayChange &&
          !readOnly && (
            <Button type="button" onClick={() => void add()}>
              <Plus />
              {t("add")}
            </Button>
          )
        }
      />
      <SearchInput
        className="max-w-md"
        aria-label={t("search")}
        placeholder={t("search")}
        value={search}
        onChange={(event) => {
          setSearch(event.target.value);
          firstPage();
        }}
      />
      <p role="status" className="sr-only">
        {searching && live("searching")}
      </p>
      {/* The pager is inside, so it stays usable and keeps the focus while another page loads. */}
      <div inert={outdated} className={`transition-opacity ${searching ? "opacity-50" : ""}`}>
        <DataTable
          columns={columns}
          data={data?.data}
          subject={{ plural: t("subject") }}
          status={{ loading: searching && !data?.data.length, error: errorText(error), retry }}
          state={{ pagination }}
          onPaginationChange={setPagination}
          rowCount={data?.meta.pagination?.offset?.totalItems}
          empty={
            pagination.pageIndex > 0 ? (
              <EmptyPage
                icon={UsersRound}
                description={t("emptyPage")}
                onPrevious={() => setPagination((previous) => ({ ...previous, pageIndex: previous.pageIndex - 1 }))}
                onFirst={firstPage}
              />
            ) : (
              <p className="py-10 text-center text-sm text-muted-foreground">{t(wanted ? "emptySearch" : "empty")}</p>
            )
          }
          renderCard={({ original }) => (
            <div className="space-y-2 px-4 py-3">
              <PersonCell person={original} />
              {original.membership && <Membership person={original} />}
              {original.represents.length > 0 && (
                <p className="text-sm wrap-anywhere">
                  {t("represents")}: <Represents person={original} />
                </p>
              )}
            </div>
          )}
        />
      </div>
    </section>
  );
}
