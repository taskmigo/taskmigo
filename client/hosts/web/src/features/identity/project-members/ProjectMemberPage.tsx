"use client";

import { useSDK } from "@taskmigo/sdk-react";
import { useQuery } from "@tanstack/react-query";
import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Button } from "@taskmigo/ui/Button";
import { Skeleton } from "@taskmigo/ui/Skeleton";
import { useTranslations } from "next-intl";
import { changeActions } from "#/features/shared/ui-access/actions.ts";
import { useShown } from "#/internal/shared/ui-access/ui-access-context.ts";
import { isRefused, SdkRequestError, unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
import type { RenderTitle } from "../access-resource/AccessResourceParts.tsx";
import { AffiliationCard } from "../organization-access/AffiliationCard.tsx";
import { projectAffiliations } from "../organization-access/affiliation-store.ts";
import { PersonAvatar } from "../PersonParts.tsx";
import { useProjectPlace } from "./project-place.ts";

/** One person of a Project with their memberships. */
export function ProjectMemberPage({ id, renderTitle }: { id: string; renderTitle: RenderTitle }) {
  const t = useTranslations("projectMembers");
  const sdk = useSDK();
  const errorText = useErrorText();
  const { organizationId, projectId, readOnly } = useProjectPlace();
  const accessScope = { organizationId, projectId };
  const mayChange = useShown(changeActions.changeProjectMembers);

  const query = useQuery({
    queryKey: ["project-members", id, projectId],
    gcTime: 0,
    retry: false,
    queryFn: async ({ signal }) =>
      unwrapSdkResult(await sdk.projectMembers.get({ userId: id, accessScope }, { signal })).data,
  });

  const person = query.data;
  const missing = query.error instanceof SdkRequestError && query.error.status === 404;

  return (
    <div className="space-y-6">
      {renderTitle({ title: person?.displayName, loading: query.isPending })}
      {query.isPending && <Skeleton aria-hidden="true" className="h-48 w-full" />}
      {query.isError && (
        <Alert variant="destructive">
          <AlertTitle>
            {missing || isRefused(query.error) ? t("unavailable") : errorText(query.error, t("loadFailed"))}
          </AlertTitle>
          {!missing && (
            <AlertDescription>
              <Button type="button" variant="outline" onClick={() => void query.refetch()}>
                {t("retry")}
              </Button>
            </AlertDescription>
          )}
        </Alert>
      )}
      {person && (
        <>
          <header className="flex min-w-0 items-center gap-4">
            <PersonAvatar person={person} className="size-12 text-sm" />
            <div className="min-w-0">
              <h1 className="text-2xl font-semibold tracking-tight wrap-anywhere">{person.displayName}</h1>
              <p className="text-sm text-muted-foreground wrap-anywhere">{person.username}</p>
            </div>
          </header>
          <AffiliationCard
            kind="membership"
            store={projectAffiliations(sdk, accessScope, person.userId)}
            editable={mayChange && !readOnly}
            records={person.memberships}
            // There are no access pages of a Project yet, so whether the person has access is not known here.
            hasAccess={undefined}
          />
        </>
      )}
    </div>
  );
}
