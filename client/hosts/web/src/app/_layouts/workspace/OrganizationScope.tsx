"use client";

import { defaultOrganizationId } from "@taskmigo/protocol";
import { withOrganization, withProject, type SdkClient } from "@taskmigo/sdk";
import { SDKProvider, useSDK } from "@taskmigo/sdk-react";
import { useQueryClient } from "@tanstack/react-query";
import { Alert, AlertTitle } from "@taskmigo/ui/Alert";
import { Button } from "@taskmigo/ui/Button";
import { Skeleton } from "@taskmigo/ui/Skeleton";
import { DialogScope } from "@taskmigo/ui/Dialogs";
import { useTranslations } from "next-intl";
import { use, useCallback, useMemo, type ReactNode } from "react";
import { AccessPlaceContext } from "#/features/identity/access-resource/access-place.ts";
import { ProjectPlaceContext } from "#/features/identity/project-members/project-place.ts";
import { QueryProvider } from "#/internal/runtime/query/QueryProvider.tsx";
import { SharedQueryClientContext } from "#/internal/runtime/organization/shared-query-client.ts";
import { WorkOrganizationContext } from "#/internal/runtime/organization/work-organization.ts";
import { UIAccessRefresher } from "#/internal/shared/ui-access/UiAccessProvider.tsx";

/** Shows work pages with the data of the selected Organization only. */
export function OrganizationScope({ children }: { children: ReactNode }) {
  const t = useTranslations("organizations");
  const { id, pending, failed, readOnly, project, refresh } = use(WorkOrganizationContext);
  // In a Project, an archived Organization matters only while it makes the Project read-only.
  const archived = readOnly && (!project || project.readOnly);

  // Without the identity of the Organization in the address, a page would read another one.
  if (failed) {
    return (
      <Alert variant="destructive">
        <AlertTitle>{t("unavailable")}</AlertTitle>
        <Button variant="outline" onClick={refresh}>
          {t("retry")}
        </Button>
      </Alert>
    );
  }
  if (pending) {
    return <Skeleton aria-hidden="true" className="h-48 w-full" />;
  }

  const content = (
    <>
      {archived && (
        <Alert className="mb-6">
          <AlertTitle>{t("readOnly")}</AlertTitle>
        </Alert>
      )}
      {children}
    </>
  );

  return id ? (
    <ForOrganization key={id} id={id} refresh={refresh}>
      {content}
    </ForOrganization>
  ) : (
    content
  );
}

/**
 * Shows the Groups, Roles, access rules and people of the selected Organization. Unlike work, these are those of the
 * Instance without a selection, so the default Organization is selected too.
 */
export function OrganizationAccessScope({ children }: { children: ReactNode }) {
  const { id, pending, failed, readOnly, refresh } = use(WorkOrganizationContext);
  const organizationId = id ?? defaultOrganizationId;
  const place = useMemo(() => ({ organizationId, readOnly }), [organizationId, readOnly]);
  const content = <AccessPlaceContext value={place}>{children}</AccessPlaceContext>;

  // The surrounding work scope shows the loading and failure states of an Organization that is not known yet.
  return id || pending || failed ? (
    content
  ) : (
    <ForOrganization id={organizationId} refresh={refresh}>
      {content}
    </ForOrganization>
  );
}

/** Shows the pages of one Project with its data only. */
export function ProjectScope({ children }: { children: ReactNode }) {
  const t = useTranslations("projects");
  const { id, project, readOnly: organizationReadOnly, refresh } = use(WorkOrganizationContext);
  const organizationId = id ?? defaultOrganizationId;
  const projectId = project?.id;
  // Whether a Project can be changed does not depend on the Organization in the address, which may be archived.
  const readOnly = !!project?.readOnly;

  const place = useMemo(
    () => ({ organizationId, projectId: projectId ?? "", readOnly }),
    [organizationId, projectId, readOnly],
  );

  const select = useCallback(
    (sdk: SdkClient) => withProject(sdk, organizationId, projectId ?? "", () => refresh?.()),
    [organizationId, projectId, refresh],
  );

  if (project?.failed) {
    return (
      <Alert variant="destructive">
        <AlertTitle>{t("unavailable")}</AlertTitle>
        <Button variant="outline" onClick={refresh}>
          {t("retry")}
        </Button>
      </Alert>
    );
  }
  if (!projectId) {
    return <Skeleton aria-hidden="true" className="h-48 w-full" />;
  }

  return (
    <Scope key={projectId} select={select}>
      <ProjectPlaceContext value={place}>
        {/* The notice of an archived Organization already says so. */}
        {project.readOnly && !organizationReadOnly && (
          <Alert className="mb-6">
            <AlertTitle>{t("readOnly")}</AlertTitle>
          </Alert>
        )}
        {children}
      </ProjectPlaceContext>
    </Scope>
  );
}

function ForOrganization({
  id,
  refresh,
  children,
}: {
  id: string;
  refresh: (() => void) | undefined;
  children: ReactNode;
}) {
  const select = useCallback((sdk: SdkClient) => withOrganization(sdk, id, () => refresh?.()), [id, refresh]);

  return <Scope select={select}>{children}</Scope>;
}

/**
 * Has its own cache, so nothing of another Organization or Project can appear in it, and its own dialogs, because a
 * dialog reads the SDK and the cache from where it is shown.
 */
function Scope({ select, children }: { select: (sdk: SdkClient) => SdkClient; children: ReactNode }) {
  const shared = useQueryClient();
  const sdk = useSDK();
  const scoped = useMemo(() => select(sdk), [sdk, select]);
  // Within a Project, the cache outside the Organization is still the shared one.
  const outer = use(SharedQueryClientContext);

  return (
    <SharedQueryClientContext value={outer ?? shared}>
      <QueryProvider>
        <SDKProvider sdk={scoped}>
          <UIAccessRefresher />
          <DialogScope>{children}</DialogScope>
        </SDKProvider>
      </QueryProvider>
    </SharedQueryClientContext>
  );
}
