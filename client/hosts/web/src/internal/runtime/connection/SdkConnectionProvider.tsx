"use client";

import { SDKProvider } from "@taskmigo/sdk-react";
import { useTranslations } from "next-intl";
import { useState, useSyncExternalStore, type ReactNode } from "react";
import { createHostConnection } from "#/internal/runtime/connection/connection.ts";
import { HostShutdownContext } from "#/internal/runtime/connection/connection-context.ts";
import { QueryProvider } from "#/internal/runtime/query/QueryProvider.tsx";

/** Publish the authenticated host SDK only after readiness succeeds. */
export function SdkConnectionProvider({ children }: { children: ReactNode }) {
  const t = useTranslations("connection");
  const [connection] = useState(createHostConnection);
  const snapshot = useSyncExternalStore(connection.subscribe, connection.getSnapshot, connection.getServerSnapshot);

  let content: ReactNode;
  if (snapshot.status === "failed") {
    content = <p role="alert">{t("failed")}</p>;
  } else if (snapshot.status === "connecting") {
    content = <p role="status">{t("connecting")}</p>;
  } else {
    content = <SDKProvider sdk={snapshot.sdk}>{children}</SDKProvider>;
  }

  return (
    <HostShutdownContext value={connection.close}>
      <QueryProvider>{content}</QueryProvider>
    </HostShutdownContext>
  );
}
