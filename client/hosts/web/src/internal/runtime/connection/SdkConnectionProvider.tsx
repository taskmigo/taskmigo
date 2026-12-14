"use client";

import { SDKProvider } from "@taskmigo/sdk-react";
import { useState, useSyncExternalStore, type ReactNode } from "react";
import { createHostConnection } from "#/internal/runtime/connection/connection.ts";
import { HostShutdownContext } from "#/internal/runtime/connection/connection-context.ts";

/** Publish the authenticated host SDK only after readiness succeeds. */
export function SdkConnectionProvider({ children }: { children: ReactNode }) {
  const [connection] = useState(createHostConnection);
  const snapshot = useSyncExternalStore(connection.subscribe, connection.getSnapshot, connection.getServerSnapshot);

  if (snapshot.status === "failed") {
    return <p role="alert">Unable to connect to workspace. Refresh the page to retry.</p>;
  }
  if (snapshot.status === "connecting") {
    return <p role="status">Connecting workspace…</p>;
  }

  return (
    <HostShutdownContext value={connection.close}>
      <SDKProvider sdk={snapshot.sdk}>{children}</SDKProvider>
    </HostShutdownContext>
  );
}
