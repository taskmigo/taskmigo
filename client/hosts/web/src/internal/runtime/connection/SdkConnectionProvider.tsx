"use client";

import { SDKProvider } from "@taskmigo/sdk-react";
import { useState, useSyncExternalStore, type ReactNode } from "react";
import { createHostConnection } from "#/internal/runtime/connection/connection.ts";
import { HostShutdownContext } from "#/internal/runtime/connection/connection-context.ts";
import { QueryProvider } from "#/internal/runtime/query/QueryProvider.tsx";

/** Publish the authenticated host SDK only after readiness succeeds. */
export function SdkConnectionProvider({ children }: { children: ReactNode }) {
  const [connection] = useState(createHostConnection);
  const snapshot = useSyncExternalStore(connection.subscribe, connection.getSnapshot, connection.getServerSnapshot);

  let content: ReactNode;
  if (snapshot.status === "failed") {
    content = <p role="alert">Unable to connect to workspace. Refresh the page to retry.</p>;
  } else if (snapshot.status === "connecting") {
    content = <p role="status">Connecting workspace…</p>;
  } else {
    content = <SDKProvider sdk={snapshot.sdk}>{children}</SDKProvider>;
  }

  return (
    <HostShutdownContext value={connection.close}>
      <QueryProvider>{content}</QueryProvider>
    </HostShutdownContext>
  );
}
