"use client";

import { defaultOrganizationId, type Organization } from "@taskmigo/protocol";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { usePathname } from "next/navigation";
import { createContext, use, useMemo, useState, type ReactNode } from "react";
import { availableOrganizationsQuery, refreshOrganizations } from "#/features/organization/organization-queries.ts";
import { useConnection } from "#/internal/runtime/connection/SdkConnectionProvider.tsx";
import {
  defaultOrganizationKey,
  organizationKeyOf,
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
 * Knows which scope and Organization the workspace is in. The address of a page of the Instance or of an Organization
 * decides; other pages keep the last one of this tab. At first that is the default Organization, or another one for a
 * User who cannot open that.
 */
export function OrganizationProvider({ children }: { children: ReactNode }) {
  const connection = useConnection();
  const client = useQueryClient();
  const pathname = usePathname();
  const inAddress = organizationKeyOf(pathname);
  const scopeInAddress = scopeOf(pathname);
  const [last, setLast] = useState(inAddress);
  const [lastScope, setLastScope] = useState(scopeInAddress);

  if (inAddress !== undefined && last !== inAddress) {
    setLast(inAddress);
  }
  if (scopeInAddress !== undefined && lastScope !== scopeInAddress) {
    setLastScope(scopeInAddress);
  }

  const {
    data: available,
    isPending,
    isFetching,
    isError,
  } = useQuery(availableOrganizationsQuery(connection.status === "ready" ? connection.sdk : undefined));

  const key = inAddress ?? last ?? firstChoice(available) ?? defaultOrganizationKey;
  const found = available?.find((organization) => organization.key.toLowerCase() === key);
  const isDefault = key === defaultOrganizationKey;
  // A new Organization is missing from the list until it has been read again.
  const pending = !isDefault && !found && (isPending || isFetching);
  const failed = !isDefault && !available && isError;
  const id = isDefault ? undefined : (found?.id ?? (pending || failed ? undefined : unknownOrganizationId));
  const selected = isDefault ? available?.find((organization) => organization.id === defaultOrganizationId) : found;
  const scope = scopeInAddress ?? lastScope;
  const listFailed = !available && isError;
  const readOnly = selected?.status === "ARCHIVED";
  const settled = isDefault ? inAddress !== undefined || !isPending : !pending && !failed;

  const organizations = useMemo(
    () => ({ id, scope, settled, available, listFailed, selected }),
    [id, scope, settled, available, listFailed, selected],
  );

  const work = useMemo(
    () => ({ id, key, pending, failed, readOnly, refresh: () => void refreshOrganizations(client) }),
    [id, key, pending, failed, readOnly, client],
  );

  return (
    <OrganizationsContext value={organizations}>
      <WorkOrganizationContext value={work}>{children}</WorkOrganizationContext>
    </OrganizationsContext>
  );
}
