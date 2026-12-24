"use client";

import { SDKProvider } from "@taskmigo/sdk-react";
import { createContext, use, useCallback, useState, useSyncExternalStore, type ReactNode } from "react";
import { createHostConnection, type Snapshot } from "#/internal/runtime/connection/connection.ts";
import { HostShutdownContext } from "#/internal/runtime/connection/connection-context.ts";
import { useUnsavedChanges } from "#/internal/runtime/unsaved-changes/unsaved-changes-context.ts";
import { QueryProvider } from "#/internal/runtime/query/QueryProvider.tsx";

const ConnectionContext = createContext<Snapshot>({ status: "connecting" });

export function useConnection() {
  return use(ConnectionContext);
}

export function SdkConnectionProvider({ children }: { children: ReactNode }) {
  const [connection] = useState(createHostConnection);
  const snapshot = useSyncExternalStore(connection.subscribe, connection.getSnapshot, connection.getServerSnapshot);

  const { release } = useUnsavedChanges();

  // Sign-out and an expired session replace the document, and nothing can be saved after this.
  const close = useCallback(() => {
    release();
    connection.close();
  }, [connection, release]);

  return (
    <HostShutdownContext value={close}>
      <QueryProvider>
        <ConnectionContext value={snapshot}>{children}</ConnectionContext>
      </QueryProvider>
    </HostShutdownContext>
  );
}

/** Only the regions that consume the SDK wait for the document Worker. */
export function SdkReady({ children, fallback }: { children: ReactNode; fallback?: ReactNode }) {
  const snapshot = useConnection();

  if (snapshot.status === "ready") {
    return <SDKProvider sdk={snapshot.sdk}>{children}</SDKProvider>;
  }

  return fallback;
}
