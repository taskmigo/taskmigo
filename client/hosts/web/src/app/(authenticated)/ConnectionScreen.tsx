"use client";

import { Button } from "@taskmigo/ui/Button";
import { StatusScreen } from "@taskmigo/ui/StatusScreen";
import { useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import type { Snapshot } from "#/internal/runtime/connection/connection.ts";
import { useConnection } from "#/internal/runtime/connection/SdkConnectionProvider.tsx";
import { SignOutForm } from "#/internal/runtime/session/SignOutForm.tsx";

/** Blurs the page and says what it is waiting for until the Kernel is connected. */
export function ConnectionScreen({ children }: { children: ReactNode }) {
  const snapshot = useConnection();
  const [revealed, setRevealed] = useState<Snapshot>();
  const ready = snapshot.status === "ready";

  // A pulsing Skeleton would make the browser blur the whole page again on every frame.
  const covered = "blur-2xl saturate-150 **:data-[slot=skeleton]:animate-none";

  return (
    <>
      <div inert={!ready} className={`transition-[filter] duration-180 ease-out${ready ? "" : ` ${covered}`}`}>
        {children}
      </div>
      {revealed !== snapshot && <ConnectionStatus snapshot={snapshot} onLeft={() => setRevealed(snapshot)} />}
    </>
  );
}

function ConnectionStatus({ snapshot, onLeft }: { snapshot: Snapshot; onLeft: () => void }) {
  const t = useTranslations("connection");

  if (snapshot.status === "failed") {
    return (
      <StatusScreen tone="failure" status={t("failed")}>
        <Button variant="outline" onClick={() => globalThis.location.reload()}>
          {t("retry")}
        </Button>
        <SignOutForm>
          <Button type="submit" variant="ghost">
            {t("signOut")}
          </Button>
        </SignOutForm>
      </StatusScreen>
    );
  }

  const starting = snapshot.status === "connecting" && snapshot.stage === "worker";

  return (
    <StatusScreen
      status={t(starting ? "starting" : "connecting")}
      leaving={snapshot.status === "ready"}
      onLeft={onLeft}
    />
  );
}
