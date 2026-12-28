"use client";

import { defaultOrganizationId, type WorkspaceDestination } from "@taskmigo/protocol";
import type { SdkClient } from "@taskmigo/sdk";
import { keepPreviousData, useIsFetching, useQuery, useQueryClient, type UseQueryOptions } from "@tanstack/react-query";
import { Alert, AlertTitle } from "@taskmigo/ui/Alert";
import { Button } from "@taskmigo/ui/Button";
import { useTranslations } from "next-intl";
import { createContext, use, useMemo, type ReactNode } from "react";
import { destinations, type Destination } from "./navigation";
import { useOrganizationSelection } from "./OrganizationProvider.tsx";
import { useConnection } from "#/internal/runtime/connection/SdkConnectionProvider.tsx";
import { SdkRequestError } from "#/internal/shared/resources/sdk-result.ts";

const accessKey = ["workspace", "access"];

interface Readable {
  items: Destination[];
  /** Some pages could not be checked. */
  incomplete: boolean;
}

const AccessContext = createContext<Readable | undefined>(undefined);

/** The pages that the User can open: those of the Instance and those of the selected Organization. */
export function useWorkspaceAccess() {
  const access = use(AccessContext);

  return { items: access?.items, incomplete: !!access?.incomplete };
}

async function readable<Item extends { capability: WorkspaceDestination }>(
  sdk: SdkClient,
  items: readonly Item[],
  organizationId: string | undefined,
  signal: AbortSignal,
) {
  const results = await Promise.all(
    items.map(async ({ capability: destination }) =>
      sdk.workspace.canRead({ destination, ...(organizationId && { organizationId }) }, { signal }).catch(() => {}),
    ),
  );

  if (results.some((result) => result && !result.ok && result.status === 401)) {
    throw new SdkRequestError(401);
  }

  return {
    items: items.filter((_, index) => results[index]?.ok),
    incomplete: results.some((result) => !result || (!result.ok && result.status !== 403)),
  };
}

export function WorkspaceAccessProvider({ children }: { children: ReactNode }) {
  const connection = useConnection();
  const { id = defaultOrganizationId, settled } = useOrganizationSelection();
  const ready = connection.status === "ready";

  const reading = (
    items: readonly Destination[],
    organizationId?: string,
  ): UseQueryOptions<Readable, Error, Readable, readonly unknown[]> => ({
    queryKey: [...accessKey, organizationId ?? "instance"],
    enabled: ready,
    gcTime: 0,
    queryFn: async ({ signal }) => {
      if (!ready) {
        throw new Error("Workspace is disconnected");
      }

      return readable(connection.sdk, items, organizationId, signal);
    },
  });

  const instance = useQuery(reading(destinations.instance));

  const organization = useQuery({
    ...reading(destinations.organization, id),
    enabled: ready && settled,
    // The menu stays in place while the pages of another Organization are checked.
    placeholderData: keepPreviousData,
  });

  const access = useMemo(
    () =>
      ready && instance.data && organization.data && !instance.isError && !organization.isError
        ? {
            items: [...organization.data.items, ...instance.data.items],
            incomplete: instance.data.incomplete || organization.data.incomplete,
          }
        : undefined,
    [ready, instance.data, instance.isError, organization.data, organization.isError],
  );

  return <AccessContext value={access}>{children}</AccessContext>;
}

export function DiscoveryFailure() {
  const status = useTranslations("connection");
  const { incomplete } = useWorkspaceAccess();
  const client = useQueryClient();
  const fetching = useIsFetching({ queryKey: accessKey }) > 0;

  if (!incomplete) {
    return;
  }

  return (
    <Alert variant="destructive">
      <AlertTitle>{status("discoveryFailed")}</AlertTitle>
      <Button variant="outline" disabled={fetching} onClick={() => void client.refetchQueries({ queryKey: accessKey })}>
        {status("retry")}
      </Button>
    </Alert>
  );
}
