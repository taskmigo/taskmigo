"use client";

import { SDKProvider } from "@taskmigo/sdk-react";
import { useState, useSyncExternalStore, type ReactNode } from "react";
import { createHostConnection } from "./connection";
import { HostShutdownContext } from "./connection-context";

export function SdkConnectionProvider({ children }: { children: ReactNode }) {
  const [connection] = useState(createHostConnection);
  const sdk = useSyncExternalStore(connection.subscribe, connection.getSnapshot, connection.getServerSnapshot);

  if (!sdk) {
    return <p role="status">Connecting workspace…</p>;
  }

  return (
    <HostShutdownContext value={connection.close}>
      <SDKProvider sdk={sdk}>{children}</SDKProvider>
    </HostShutdownContext>
  );
}
