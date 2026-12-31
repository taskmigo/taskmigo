"use client";

import { defaultOrganizationId, type AvailableProject, type Organization } from "@taskmigo/protocol";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { usePathname } from "next/navigation";
import { createContext, use, useMemo, useState, type ReactNode } from "react";
import { availableOrganizationsQuery, refreshOrganizations } from "#/features/organization/organization-queries.ts";
import { addressedProjectQuery, availableProjectsQuery, refreshProjects } from "#/features/project/project-queries.ts";
import { useConnection } from "#/internal/runtime/connection/SdkConnectionProvider.tsx";
import {
  defaultOrganizationKey,
  organizationKeyOf,
  projectKeyOf,
  scopeOf,
  WorkOrganizationContext,
  type WorkspaceScope,
} from "#/internal/runtime/organization/work-organization.ts";

interface Organizations {
  /** The selected Organization; missing for the default one. */
  readonly id?: string | undefined;
  /** The scope of the current page, or of the last one that had a scope. */
  readonly scope?: WorkspaceScope | undefined;
  /**
   * Whether it is settled which Organization the workspace is in. It depends on which Organizations the User can open,
   * except where the address names the default one.
   */
  readonly settled: boolean;
  /** The Organizations that the User can open. */
  readonly available?: readonly Organization[] | undefined;
  /** Whether that list could not be read. */
  readonly listFailed?: boolean | undefined;
  /** The selected Organization, if it is one of them. */
  readonly selected?: Organization | undefined;
  /** The Projects that the User can open, in every Organization. */
  readonly projects?: readonly AvailableProject[] | undefined;
  /** The selected Project, if it is one of them. */
  readonly selectedProject?: AvailableProject | undefined;
}

const OrganizationsContext = createContext<Organizations>({ settled: false });

export function useOrganizationSelection() {
  return use(OrganizationsContext);
}

/** No Organization has this identity, so the server answers as for any other unknown one. */
export const unknownOrganizationId = "00000000-0000-0000-0000-000000000000";

/** An Organization to start in when the User cannot open the default one. */
function firstChoice(available: readonly Organization[] = []) {
  return available.some(({ id }) => id === defaultOrganizationId)
    ? undefined
    : (available.find(({ status }) => status === "ACTIVE") ?? available[0])?.key.toLowerCase();
}

/**
 * Knows which scope, Organization and Project the workspace is in. The address of a page of the Instance, of an
 * Organization or of a Project decides; other pages keep the last one of this tab. At first that is the default
 * Organization, or another one for a User who cannot open that. A User who can open no Organization starts in a Project.
 */
export function OrganizationProvider({ children }: { children: ReactNode }) {
  const connection = useConnection();
  const client = useQueryClient();
  const pathname = usePathname();
  const inAddress = organizationKeyOf(pathname);
  const scopeInAddress = scopeOf(pathname);
  const projectInAddress = projectKeyOf(pathname);
  const [last, setLast] = useState(inAddress);
  const [lastScope, setLastScope] = useState(scopeInAddress);
  const [lastProject, setLastProject] = useState(projectInAddress);

  if (inAddress !== undefined && last !== inAddress) {
    setLast(inAddress);
  }
  if (scopeInAddress !== undefined && lastScope !== scopeInAddress) {
    setLastScope(scopeInAddress);
  }
  // A page of an Organization or of the Instance leaves the Project.
  if (scopeInAddress !== undefined && lastProject !== projectInAddress) {
    setLastProject(projectInAddress);
  }

  const sdk = connection.status === "ready" ? connection.sdk : undefined;
  const { data: available, isPending, isFetching, isError } = useQuery(availableOrganizationsQuery(sdk));
  const projectList = useQuery(availableProjectsQuery(sdk));
  const projects = projectList.data;
  const projectsPending = projectList.isPending || projectList.isFetching;
  const projectsFailed = !projects && projectList.isError;

  const home =
    available?.length === 0 ? (projects?.find(({ status }) => status === "ACTIVE") ?? projects?.[0]) : undefined;
  // Until the Projects are read, it is unknown where somebody without an Organization starts.

  const homePending = inAddress === undefined && last === undefined && available?.length === 0 && projectList.isPending;

  const key =
    inAddress ?? last ?? home?.organization.key.toLowerCase() ?? firstChoice(available) ?? defaultOrganizationKey;

  const found = available?.find((organization) => organization.key.toLowerCase() === key);

  const inOrganization = useMemo(
    () => projects?.filter((project) => project.organization.key.toLowerCase() === key),
    [projects, key],
  );

  const scope = scopeInAddress ?? lastScope ?? (home && "project");

  const projectKey =
    scope === "project" ? (scopeInAddress ? projectInAddress : (lastProject ?? home?.key.toLowerCase())) : undefined;

  const listed = inOrganization?.find((project) => project.key.toLowerCase() === projectKey);
  // A shared Project is listed below the Organizations that the User can open, and its address works below every one.
  const address = projects && projectKey && !listed ? { organizationKey: key, projectKey } : undefined;
  const addressed = useQuery(addressedProjectQuery(sdk, address));
  const addressPending = !!address && (addressed.isPending || addressed.isFetching);
  const addressFailed = !!address && addressed.isError;
  const selectedProject = listed ?? addressed.data?.[0];

  // Somebody with access in a Project only knows its Organization from the Project.
  const known = found?.id ?? inOrganization?.[0]?.organization.id ?? selectedProject?.organization.id;
  const isDefault = key === defaultOrganizationKey;
  // A new Organization is missing from the list until it has been read again.
  const pending = !isDefault && !known && (isPending || isFetching || projectsPending || addressPending);
  // Without the Projects, it stays unknown where somebody without an Organization starts.
  const homeFailed = inAddress === undefined && last === undefined && available?.length === 0 && projectsFailed;
  const failed = homeFailed || (!isDefault && !known && ((!available && isError) || projectsFailed || addressFailed));
  const id = isDefault ? undefined : (known ?? (pending || failed ? undefined : unknownOrganizationId));
  const selected = isDefault ? available?.find((organization) => organization.id === defaultOrganizationId) : found;
  const listFailed = !available && isError;
  const readOnly = selected?.status === "ARCHIVED";

  const projectPending = !!projectKey && !selectedProject && (projectsPending || addressPending);
  const projectFailed = !!projectKey && !selectedProject && (projectsFailed || addressFailed);
  const projectId = selectedProject?.id ?? (projectPending || projectFailed ? undefined : unknownOrganizationId);
  const projectReadOnly = selectedProject?.status === "ARCHIVED";

  const knownPlace = isDefault ? (inAddress !== undefined || !isPending) && !homeFailed : !pending && !failed;
  const settled = knownPlace && !homePending && !projectPending && !projectFailed;

  const organizations = useMemo(
    () => ({ id, scope, settled, available, listFailed, selected, projects, selectedProject }),
    [id, scope, settled, available, listFailed, selected, projects, selectedProject],
  );

  const project = useMemo(
    () =>
      projectKey === undefined
        ? undefined
        : { id: projectId, pending: projectPending, failed: projectFailed, readOnly: projectReadOnly },
    [projectKey, projectId, projectPending, projectFailed, projectReadOnly],
  );

  const work = useMemo(
    () => ({
      id,
      key,
      projectKey,
      project,
      pending,
      failed,
      readOnly,
      refresh: () => void Promise.all([refreshOrganizations(client), refreshProjects(client)]),
    }),
    [id, key, projectKey, project, pending, failed, readOnly, client],
  );

  return (
    <OrganizationsContext value={organizations}>
      <WorkOrganizationContext value={work}>{children}</WorkOrganizationContext>
    </OrganizationsContext>
  );
}
