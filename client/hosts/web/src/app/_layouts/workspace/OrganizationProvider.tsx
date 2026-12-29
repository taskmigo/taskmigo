"use client";

import { defaultOrganizationId, type Organization } from "@taskmigo/protocol";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { usePathname, useSearchParams } from "next/navigation";
import { createContext, use, useMemo, useState, type ReactNode } from "react";
import { z } from "zod";
import { availableOrganizationsQuery, refreshOrganizations } from "#/features/organization/organization-queries.ts";
import { useConnection } from "#/internal/runtime/connection/SdkConnectionProvider.tsx";
import {
  organizationParameter,
  workNamespace,
  WorkOrganizationContext,
} from "#/internal/runtime/organization/work-organization.ts";

interface Organizations {
  /** The selected Organization; missing for the default one. */
  readonly id?: string | undefined;
  /**
   * Whether it is settled which Organization the workspace is in. The address of a work page settles it at once;
   * elsewhere it depends on which Organizations the User can open.
   */
  readonly settled: boolean;
  /** The Organizations that the User can open. */
  readonly available?: readonly Organization[] | undefined;
  /** The selected Organization, if it is one of them. */
  readonly selected?: Organization | undefined;
}

const OrganizationsContext = createContext<Organizations>({ settled: false });

export function useOrganizationSelection() {
  return use(OrganizationsContext);
}

/** No Organization has this identity, so the server answers as for any other unknown one. */
const unknownId = "00000000-0000-0000-0000-000000000000";

/** The Organization that the address names, or undefined for the default one. */
function addressed(parameters: { getAll(name: string): string[] }) {
  const values = parameters.getAll(organizationParameter);
  if (values.length === 0) {
    return;
  }
  const id = values.length === 1 ? z.uuid().safeParse(values[0]?.toLowerCase()).data : undefined;

  return id === defaultOrganizationId ? undefined : (id ?? unknownId);
}

/** An Organization to start in when the User cannot open the default one. */
function firstChoice(available: readonly Organization[] = []) {
  return available.some(({ id }) => id === defaultOrganizationId)
    ? undefined
    : (available.find(({ status }) => status === "ACTIVE") ?? available[0])?.id;
}

/**
 * Knows which Organization the workspace is in. The address of a work page decides; other pages, which belong to all
 * Organizations, keep the last one of this tab. At first that is the default Organization, or another one for a User who
 * cannot open that.
 */
export function OrganizationProvider({ children }: { children: ReactNode }) {
  const connection = useConnection();
  const client = useQueryClient();
  const inAddress = addressed(useSearchParams());
  const working = usePathname().startsWith(workNamespace);
  const [last, setLast] = useState(working ? inAddress : undefined);

  if (working && last !== inAddress) {
    setLast(inAddress);
  }

  const { data: available, isPending } = useQuery(
    availableOrganizationsQuery(connection.status === "ready" ? connection.sdk : undefined),
  );

  const id = working ? inAddress : (last ?? firstChoice(available));
  const selected = available?.find((organization) => organization.id === (id ?? defaultOrganizationId));
  const readOnly = selected?.status === "ARCHIVED";
  const settled = working || !isPending;

  const organizations = useMemo(() => ({ id, settled, available, selected }), [id, settled, available, selected]);

  const work = useMemo(
    () => ({ id, readOnly, refresh: () => void refreshOrganizations(client) }),
    [id, readOnly, client],
  );

  return (
    <OrganizationsContext value={organizations}>
      <WorkOrganizationContext value={work}>{children}</WorkOrganizationContext>
    </OrganizationsContext>
  );
}
