"use client";

import { useIsFetching, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, AlertTitle } from "@taskmigo/ui/Alert";
import { Button } from "@taskmigo/ui/Button";
import type { AppLink } from "@taskmigo/protocol";
import { useLocale, useTranslations } from "next-intl";
import { createContext, useContext, type ReactNode } from "react";
import { useConnection } from "#/internal/runtime/connection/SdkConnectionProvider.tsx";
import { SdkRequestError } from "#/internal/shared/resources/sdk-result.ts";

const accessKey = ["workspace", "access"];

// The context carries the cached query result itself. Its identity changes only when the result does, so consumers
// are not re-rendered by anything else and the value needs no memoization.
const AccessContext = createContext<{ links: AppLink[]; incomplete: boolean } | undefined>(undefined);

export function useWorkspaceAccess() {
  const access = useContext(AccessContext);

  return { links: access?.links, incomplete: !!access?.incomplete };
}

export function WorkspaceAccessProvider({ children }: { children: ReactNode }) {
  const connection = useConnection();
  const locale = useLocale();

  const access = useQuery({
    queryKey: [...accessKey, locale],
    enabled: connection.status === "ready",
    gcTime: 0,
    queryFn: async ({ signal }) => {
      if (connection.status !== "ready") {
        throw new Error("Workspace is disconnected");
      }
      let result;
      try {
        result = await connection.sdk.apps.list({ locale }, { signal });
      } catch {
        return { links: [], incomplete: true };
      }

      if (result.ok) {
        return { links: result.value.data.flatMap((app) => app.links), incomplete: false };
      }
      if (result.status === 401) {
        throw new SdkRequestError(401);
      }

      return { links: [], incomplete: result.status !== 403 };
    },
  });

  return (
    <AccessContext.Provider value={connection.status === "ready" && access.isSuccess ? access.data : undefined}>
      {children}
    </AccessContext.Provider>
  );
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
