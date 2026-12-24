"use client";

import { useIsFetching, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, AlertTitle } from "@taskmigo/ui/Alert";
import { Button } from "@taskmigo/ui/Button";
import { useTranslations } from "next-intl";
import { createContext, useContext, type ReactNode } from "react";
import { destinations } from "./navigation";
import { useConnection } from "#/internal/runtime/connection/SdkConnectionProvider.tsx";
import { SdkRequestError } from "#/internal/shared/resources/sdk-result.ts";

const accessKey = ["workspace", "access"];

// The context carries the cached query result itself. Its identity changes only when the result does, so consumers
// are not re-rendered by anything else and the value needs no memoization.
const AccessContext = createContext<{ readable: string[]; incomplete: boolean } | undefined>(undefined);

export function useWorkspaceAccess() {
  const access = useContext(AccessContext);
  const readable = access ? new Set(access.readable) : undefined;

  return {
    items: readable ? destinations.filter((destination) => readable.has(destination.capability)) : undefined,
    incomplete: !!access?.incomplete,
  };
}

export function WorkspaceAccessProvider({ children }: { children: ReactNode }) {
  const connection = useConnection();

  const access = useQuery({
    queryKey: accessKey,
    enabled: connection.status === "ready",
    gcTime: 0,
    queryFn: async ({ signal }) => {
      if (connection.status !== "ready") {
        throw new Error("Workspace is disconnected");
      }
      let result;
      try {
        result = await connection.sdk.apps.list({ signal });
      } catch {
        return { readable: [], incomplete: true };
      }

      if (result.ok) {
        return { readable: result.value.data.map((app) => app.code), incomplete: false };
      }
      if (result.status === 401) {
        throw new SdkRequestError(401);
      }

      return { readable: [], incomplete: result.status !== 403 };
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
