"use client";

import { Button } from "@taskmigo/ui/Button";
import { StatusScreen, statusScreenHeld } from "@taskmigo/ui/StatusScreen";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, type ReactNode, type Ref } from "react";
import type { Snapshot } from "#/internal/runtime/connection/connection.ts";
import { useConnection } from "#/internal/runtime/connection/SdkConnectionProvider.tsx";
import { SignOutForm } from "#/internal/runtime/session/SignOutForm.tsx";

/** Blurs the page and says what it is waiting for until the Kernel is connected. */
export function ConnectionScreen({ children }: { children: ReactNode }) {
  const snapshot = useConnection();
  const screen = useRef<HTMLDivElement>(null);
  // Each names the connection it belongs to, so a new connection starts covered again.
  const [uncovered, setUncovered] = useState<Snapshot>();
  const [revealed, setRevealed] = useState<Snapshot>();
  const open = uncovered === snapshot;

  useEffect(() => {
    if (snapshot.status !== "ready" || !screen.current) {
      return;
    }
    let current = true;

    void statusScreenHeld(screen.current).then(() => {
      if (current) {
        setUncovered(snapshot);
      }
    });

    return () => {
      current = false;
    };
  }, [snapshot]);

  // A pulsing Skeleton would make the browser blur the whole page again on every frame.
  const covered = "blur-2xl saturate-150 **:data-[slot=skeleton]:animate-none";

  return (
    <>
      <div inert={!open} className={`transition-[filter] duration-180 ease-out${open ? "" : ` ${covered}`}`}>
        {children}
      </div>
      {revealed !== snapshot && (
        <ConnectionStatus screen={screen} snapshot={snapshot} leaving={open} onLeft={() => setRevealed(snapshot)} />
      )}
    </>
  );
}

function ConnectionStatus({
  screen,
  snapshot,
  leaving,
  onLeft,
}: {
  screen: Ref<HTMLDivElement>;
  snapshot: Snapshot;
  leaving: boolean;
  onLeft: () => void;
}) {
  const t = useTranslations("connection");

  if (snapshot.status === "failed") {
    return (
      <StatusScreen ref={screen} tone="failure" status={t("failed")}>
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
    <StatusScreen ref={screen} status={t(starting ? "starting" : "connecting")} leaving={leaving} onLeft={onLeft} />
  );
}
