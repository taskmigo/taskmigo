"use client";

import { changeActions } from "#/features/shared/ui-access/actions.ts";
import { useShown } from "#/internal/shared/ui-access/ui-access-context.ts";
import type { AccessReference, OrganizationPersonSummary } from "@taskmigo/protocol";
import { useSDK } from "@taskmigo/sdk-react";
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
import { useSearchQuery } from "#/internal/shared/resources/use-search-query.ts";
import { organizationPersonPath } from "#/routes.ts";
import { useAccessPlace } from "../access-resource/access-place.ts";
import { AssignmentPicker } from "../AssignmentPicker.tsx";
import { EmptyPage } from "../PeopleEmpty.tsx";
import { PersonAvatar, StatusBadge } from "../PersonParts.tsx";
import { FindPersonDialog } from "./FindPersonDialog.tsx";
import { organizationPersonParts } from "./organization-person-parts.ts";

const columnHelper = createColumnHelper<DataTableFeatures, OrganizationPersonSummary>();

const membershipLabels = { CURRENT: "member", UPCOMING: "upcoming", ENDED: "former" } as const;

function Membership({ person }: { person: OrganizationPersonSummary }) {
  const t = useTranslations("affiliations");

  return person.membership ? (
    <Badge variant={person.membership === "CURRENT" ? "default" : "secondary"}>
      {t(`membershipStates.${membershipLabels[person.membership]}`)}
    </Badge>
  ) : (
    "—"
  );
}

function Engagements({ person }: { person: OrganizationPersonSummary }) {
  const t = useTranslations("affiliations.types");

  return person.engagements.length === 0 ? (
    "—"
  ) : (
    <span className="flex flex-wrap gap-1 whitespace-normal">
      {person.engagements.map((type) => (
        <Badge key={type} variant="outline">
          {t(type)}
        </Badge>
      ))}
    </span>
  );
}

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

/** What only the managing Organization is told about an account. */
function ManagedAccount({ person }: { person: OrganizationPersonSummary }) {
  const t = useTranslations("people.managedBy");
  const account = person.managedAccount;

  if (!account) {
    return;
  }

  const unrecorded = person.membership !== "CURRENT" && person.engagements.length === 0;

  return (
    <span className="flex max-w-64 flex-wrap items-center gap-x-2 gap-y-1 text-xs whitespace-normal">
      {account.emails.map((email) => (
        <span key={email} className="break-all text-muted-foreground">
          {email}
        </span>
      ))}
      {account.status !== "ACTIVE" && <StatusBadge status={account.status} />}
      {unrecorded && <Badge variant="outline">{t("account")}</Badge>}
    </span>
  );
}

function PersonCell({ person }: { person: OrganizationPersonSummary }) {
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
        <ManagedAccount person={person} />
      </span>
    </span>
  );
}

/** Everybody with a membership, an engagement or access in the Organization. */
export function OrganizationPeople({ mayFindPeople }: { mayFindPeople: boolean }) {
  const t = useTranslations("organizationAccess");
  const live = useTranslations("liveSearch");
  const sdk = useSDK();
  const errorText = useErrorText();
  const router = useRouter();
  const workPath = useWorkPath();
  const { open } = useDialogs();
  const { organizationId = "", readOnly } = useAccessPlace();
  const mayChangeAccess = useShown(changeActions.changeAccess);
  const mayChangeMemberships = useShown(changeActions.changeMemberships);
  const mayChangeEngagements = useShown(changeActions.changeEngagements);
  const canChange = mayChangeAccess || mayChangeMemberships || mayChangeEngagements;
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
    queryKey: ["organization-people", "list", organizationId, pagination.pageSize],
    search,
    page: pagination.pageIndex + 1,
    read: async (term, signal) =>
      unwrapSdkResult(
        await sdk.organizationPeople.list(
          {
            page: pagination.pageIndex + 1,
            pageSize: pagination.pageSize,
            ...(term && { search: term }),
            accessScope: { organizationId },
          },
          { signal },
        ),
      ),
  });

  // The server leaves Groups and Roles out for a viewer who may not list access.
  const holdsAccess = data?.data.some((person) => person.groups) ?? false;
  const accessShown = useShown(organizationPersonParts.access);
  const showsMemberships = useShown(organizationPersonParts.memberships);
  const showsEngagements = useShown(organizationPersonParts.engagements);
  const showsAccess = holdsAccess && accessShown;

  const columns = useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor("displayName", {
          header: t("person"),
          cell: ({ row }) => <PersonCell person={row.original} />,
        }),
        ...(showsMemberships
          ? [
              columnHelper.accessor("membership", {
                header: t("membership"),
                enableSorting: false,
                cell: ({ row }) => <Membership person={row.original} />,
              }),
            ]
          : []),
        ...(showsEngagements
          ? [
              columnHelper.accessor("engagements", {
                header: t("engagement"),
                enableSorting: false,
                cell: ({ row }) => <Engagements person={row.original} />,
              }),
            ]
          : []),
        ...(showsAccess
          ? [
              columnHelper.accessor("groups", {
                header: t("groups"),
                enableSorting: false,
                cell: ({ getValue }) => <Names items={getValue() ?? []} />,
              }),
              columnHelper.accessor("roles", {
                header: t("roles"),
                enableSorting: false,
                cell: ({ getValue }) => <Names items={getValue() ?? []} />,
              }),
            ]
          : []),
      ]),
    [t, showsAccess, showsMemberships, showsEngagements],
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
    unwrapSdkResult(await sdk.organizationPeople.lookup({ username, accessScope: { organizationId } })).data.userId;

  async function add() {
    const id = mayFindPeople ? await pick() : await open(FindPersonDialog, { find });

    if (id) {
      router.push(workPath(organizationPersonPath(id)));
    }
  }

  return (
    <section className="space-y-4">
      <ListHeading
        title={t("title")}
        description={t("subtitle")}
        action={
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
              <div className="flex flex-wrap items-center gap-2">
                {showsMemberships && original.membership && <Membership person={original} />}
                {showsEngagements && original.engagements.length > 0 && <Engagements person={original} />}
              </div>
              {showsAccess && (original.groups?.length ?? 0) + (original.roles?.length ?? 0) > 0 && (
                <Names items={[...(original.groups ?? []), ...(original.roles ?? [])]} />
              )}
            </div>
          )}
        />
      </div>
    </section>
  );
}
