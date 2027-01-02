"use client";

import { personFields } from "./person-parts.ts";
import { changeActions, pageActions } from "#/features/shared/ui-access/actions.ts";
import { useShown } from "#/internal/shared/ui-access/ui-access-context.ts";
import { useQuery } from "@tanstack/react-query";
import type { userDetailEnvelope } from "@taskmigo/protocol";
import { useSDK } from "@taskmigo/sdk-react";
import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Button } from "@taskmigo/ui/Button";
import { Skeleton } from "@taskmigo/ui/Skeleton";
import { Pencil } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { formLinkVariants } from "@taskmigo/ui/Form";
import type { z } from "zod";
import type { ReactNode } from "react";
import { editPersonPath, routes } from "#/routes.ts";
import { DeleteFromPage } from "#/features/shared/list/DeleteFromPage.tsx";
import { useDeletePeople } from "./people-queries.ts";
import { selectableIds } from "./people-selection.ts";
import { SdkRequestError, unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { AccessList } from "./AccessList.tsx";
import { OptionalInstant } from "#/features/account/time-zone/Instant.tsx";
import { DetailField } from "./DetailField.tsx";
import { ManagedBy } from "./ManagedBy.tsx";
import { PersonSection } from "./PersonSection.tsx";
import { UIResource } from "#/internal/shared/ui-access/UiResource.tsx";
import { EffectiveStatements } from "./EffectiveStatements.tsx";
import { SetPersonPassword } from "./SetPersonPassword.tsx";
import { PersonAvatar, StatusBadge } from "./PersonParts.tsx";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";

/** Access refusals and missing people read the same, so the page never confirms that someone exists. */
function isUnavailable(error: unknown) {
  return error instanceof SdkRequestError && (error.status === 403 || error.status === 404);
}

type PersonDetails = z.infer<typeof userDetailEnvelope>["data"];

function Profile({ person }: { person: PersonDetails }) {
  const t = useTranslations("people.detail");
  const columns = useTranslations("people.columns");
  const emails = person.emails ?? [];

  const show = {
    firstName: useShown(personFields.firstName),
    lastName: useShown(personFields.lastName),
    displayName: useShown(personFields.displayName),
    username: useShown(personFields.username),
    email: useShown(personFields.email),
    retainedAt: useShown(personFields.retainedAt),
  };

  return (
    <PersonSection id="person-profile" title={t("profile")}>
      <dl className="grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">
        {show.firstName && <DetailField label={columns("firstName")}>{person.firstName || "—"}</DetailField>}
        {show.lastName && <DetailField label={columns("lastName")}>{person.lastName || "—"}</DetailField>}
        {show.displayName && <DetailField label={t("displayName")}>{person.displayName || "—"}</DetailField>}
        {show.username && <DetailField label={columns("username")}>{person.username || "—"}</DetailField>}
        {show.email && (
          <DetailField label={columns("email")} wide>
            {emails.length > 0 ? (
              <ul className="space-y-1">
                {emails.map((email) => (
                  <li key={email}>{email}</li>
                ))}
              </ul>
            ) : (
              "—"
            )}
          </DetailField>
        )}
        {show.retainedAt && person.status === "RETAINED" && (
          <DetailField label={columns("retainedAt")}>
            <OptionalInstant at={person.retainedAt} />
          </DetailField>
        )}
      </dl>
    </PersonSection>
  );
}

function Access({ person }: { person: PersonDetails }) {
  const t = useTranslations("people.detail");

  return (
    <PersonSection id="person-access" title={t("access")}>
      <AccessList
        sides={[
          { kind: "group", assigned: person.groups?.assigned ?? [], inherited: person.groups?.inherited ?? [] },
          { kind: "role", assigned: person.roles?.assigned ?? [], inherited: person.roles?.inherited ?? [] },
        ]}
      />
    </PersonSection>
  );
}

export function PersonDetail({
  id,
  userId,
  renderTitle,
}: {
  id: string;
  /** Who is signed in. Nobody deletes their own account. */
  userId: string;
  renderTitle?: (state: { title?: string | undefined; loading: boolean }) => ReactNode;
}) {
  const t = useTranslations("people.detail");
  const sdk = useSDK();

  const errorText = useErrorText();
  const showDisplayName = useShown(personFields.displayName);
  const showUsername = useShown(personFields.username);
  const showStatus = useShown(personFields.status);
  const canEdit = useShown(pageActions.editPerson);
  const canDelete = useShown(changeActions.deletePeople);
  const deletion = useDeletePeople(id);
  const canSetPassword = useShown(changeActions.setPassword);

  // Never reuse a cached person: access can change between visits.
  const resource = useQuery({
    queryKey: ["users", id],
    gcTime: 0,
    retry: false,
    queryFn: async ({ signal }) => unwrapSdkResult(await sdk.users.get({ id }, { signal })),
  });

  if (resource.isPending) {
    return (
      <>
        {renderTitle?.({ loading: true })}
        <div role="status" aria-label={t("loading")} className="space-y-4">
          <Skeleton aria-hidden="true" className="h-10 w-64" />
          <Skeleton aria-hidden="true" className="h-24 w-full" />
        </div>
      </>
    );
  }
  if (resource.isError && isUnavailable(resource.error)) {
    return (
      <>
        {renderTitle?.({ loading: false })}
        <Alert>
          <AlertTitle>{t("unavailableTitle")}</AlertTitle>
          <AlertDescription>{errorText(resource.error, t("unavailableDescription"))}</AlertDescription>
        </Alert>
      </>
    );
  }
  if (resource.isError) {
    return (
      <>
        {renderTitle?.({ loading: false })}
        <Alert variant="destructive">
          <AlertTitle>{errorText(resource.error, t("loadFailed"))}</AlertTitle>
          <AlertDescription>
            <Button variant="outline" onClick={() => void resource.refetch()}>
              {t("retry")}
            </Button>
          </AlertDescription>
        </Alert>
      </>
    );
  }

  const person = resource.data.data;
  // Only what may be shown names the person, in the heading, the address bar and the dialogs.
  const displayName = showDisplayName ? (person.displayName ?? undefined) : undefined;
  const username = showUsername ? (person.username ?? undefined) : undefined;
  const name = displayName ?? username;

  return (
    <article aria-label={t("workspace")} className="min-w-0 space-y-6">
      {renderTitle?.({ title: name, loading: false })}
      <header className="flex flex-wrap items-center gap-4 sm:gap-5">
        <PersonAvatar person={{ ...person, displayName, username }} className="size-16 shrink-0 text-xl" />
        <div className="min-w-0 flex-1 basis-48">
          <h1 className="text-3xl font-bold tracking-tight break-words">{name ?? t("workspace")}</h1>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
            {showUsername && <p className="font-mono text-sm break-words text-muted-foreground">{username ?? "—"}</p>}
            {showStatus && <StatusBadge status={person.status} />}
          </div>
        </div>
        {canSetPassword && person.status === "ACTIVE" && <SetPersonPassword id={id} name={name ?? ""} />}
        {canEdit && person.status !== "RETAINED" && (
          <Link href={editPersonPath(id)} className={formLinkVariants("outline") + " w-full sm:w-auto"}>
            <Pencil />
            {t("edit")}
          </Link>
        )}
        <DeleteFromPage
          offered={canDelete && selectableIds([person], userId).length > 0}
          copy="people.delete"
          item={{ id, displayName: name }}
          listPath={routes.people}
          remove={deletion.mutateAsync}
          onRefused={() => void resource.refetch()}
        />
      </header>
      <UIResource id="people.detail.profile" label="Profile of a person" context="instance">
        <Profile person={person} />
      </UIResource>
      <UIResource id="people.detail.managed-by" label="Managing Organization of a person" context="instance">
        <ManagedBy
          id={id}
          name={name ?? ""}
          managingOrganization={person.managingOrganization ?? undefined}
          // Nobody chooses who manages their own account, and the System User stays with the Instance.
          changeable={id !== userId && person.username !== "system" && person.status !== "RETAINED"}
        />
      </UIResource>
      <UIResource id="people.detail.access" label="Access of a person" context="instance">
        <Access person={person} />
      </UIResource>
      <UIResource id="people.detail.effective-statements" label="Effective Statements of a person" context="instance">
        <EffectiveStatements id={id} />
      </UIResource>
    </article>
  );
}
