"use client";

import { changeActions } from "#/features/shared/ui-access/actions.ts";
import { useShown } from "#/internal/shared/ui-access/ui-access-context.ts";
import type { AccessReference, GrantHolder } from "@taskmigo/protocol";
import { useSDK } from "@taskmigo/sdk-react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { createColumnHelper, type PaginationState } from "@tanstack/react-table";
import { Badge } from "@taskmigo/ui/Badge";
import { Button } from "@taskmigo/ui/Button";
import { DataTable, type DataTableFeatures } from "@taskmigo/ui/DataTable";
import { useDialogs } from "@taskmigo/ui/Dialogs";
import { SearchInput } from "@taskmigo/ui/Form";
import { Plus, UsersRound } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useWorkPath } from "#/internal/runtime/organization/work-organization.ts";
import { ListHeading } from "#/internal/shared/resources/ListHeading.tsx";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
import { organizationPersonPath } from "#/routes.ts";
import { useAccessPlace } from "../access-resource/access-place.ts";
import { AssignmentPicker } from "../AssignmentPicker.tsx";
import { EmptyPage } from "../PeopleEmpty.tsx";
import { PersonAvatar } from "../PersonParts.tsx";

const columnHelper = createColumnHelper<DataTableFeatures, GrantHolder>();

function Names({ items }: { items: readonly AccessReference[] }) {
  return items.length === 0 ? (
    "—"
  ) : (
    <span className="flex flex-wrap gap-1 whitespace-normal">
      {items.map(({ id, displayName }) => (
        <Badge key={id} variant="secondary" className="wrap-anywhere whitespace-normal">
          {displayName}
        </Badge>
      ))}
    </span>
  );
}

function PersonCell({ person }: { person: GrantHolder }) {
  const workPath = useWorkPath();

  return (
    <span className="flex min-w-0 items-center gap-3">
      <PersonAvatar person={person} />
      <span className="min-w-0">
        <Link
          href={workPath(organizationPersonPath(person.userId))}
          className="block truncate rounded-sm font-medium hover:underline focus-visible:underline"
        >
          {person.displayName}
        </Link>
        <span className="block truncate text-xs text-muted-foreground">{person.username}</span>
      </span>
    </span>
  );
}

/** Everybody who was given something in the Organization, with what was assigned to them directly. */
export function PeopleWithAccess({ mayFindPeople }: { mayFindPeople: boolean }) {
  const t = useTranslations("organizationAccess");
  const sdk = useSDK();
  const errorText = useErrorText();
  const router = useRouter();
  const workPath = useWorkPath();
  const { open } = useDialogs();
  const { organizationId = "", readOnly } = useAccessPlace();
  const canChange = useShown(changeActions.changeAccess);
  const [search, setSearch] = useState("");
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 20 });
  const wanted = search.trim();

  const query = useQuery({
    queryKey: ["grants", "list", wanted, pagination],
    gcTime: 0,
    placeholderData: keepPreviousData,
    queryFn: async ({ signal }) =>
      unwrapSdkResult(
        await sdk.grants.list(
          {
            page: pagination.pageIndex + 1,
            pageSize: pagination.pageSize,
            ...(wanted && { search: wanted }),
            accessScope: { organizationId },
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
        columnHelper.accessor("groups", {
          header: t("groups"),
          enableSorting: false,
          cell: ({ getValue }) => <Names items={getValue()} />,
        }),
        columnHelper.accessor("roles", {
          header: t("roles"),
          enableSorting: false,
          cell: ({ getValue }) => <Names items={getValue()} />,
        }),
      ]),
    [t],
  );

  const firstPage = () => setPagination((previous) => ({ ...previous, pageIndex: 0 }));

  async function add() {
    const [person] =
      (await open(AssignmentPicker, { kind: "people", single: true, description: t("pick"), selected: [] })) ?? [];

    if (person) {
      router.push(workPath(organizationPersonPath(person.id)));
    }
  }

  return (
    <section className="space-y-4">
      <ListHeading
        title={t("title")}
        description={t("subtitle")}
        action={
          mayFindPeople &&
          canChange &&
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
      <DataTable
        columns={columns}
        data={query.data?.data}
        subject={{ plural: t("subject") }}
        status={{ loading: query.isPending, error: errorText(query.error), retry: () => void query.refetch() }}
        state={{ pagination }}
        onPaginationChange={setPagination}
        rowCount={query.data?.meta.pagination?.offset?.totalItems}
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
            {original.groups.length + original.roles.length > 0 && (
              <Names items={[...original.groups, ...original.roles]} />
            )}
          </div>
        )}
      />
    </section>
  );
}
