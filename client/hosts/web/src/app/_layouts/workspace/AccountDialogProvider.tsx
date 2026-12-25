"use client";

import type { LocalePreference } from "@taskmigo/foundation/locale";
import { useCallback, useRef, useState, type ReactNode } from "react";
import { SdkReady } from "#/internal/runtime/connection/SdkConnectionProvider.tsx";
import { AccountDialog } from "#/features/account/AccountDialog.tsx";
import { AccountDialogContext } from "./account-dialog-context.ts";

/** Holds the one Account dialog of the workspace, so it outlives the menu or drawer that opens it. */
export function AccountDialogProvider({
  name,
  languagePreference,
  children,
}: {
  name: string;
  languagePreference: LocalePreference;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLElement>(null);

  const openAccount = useCallback((element: HTMLElement | null) => {
    opener.current = element;
    setOpen(true);
  }, []);

  return (
    <AccountDialogContext value={openAccount}>
      {children}
      <SdkReady>
        <AccountDialog
          open={open}
          onOpenChange={setOpen}
          name={name}
          languagePreference={languagePreference}
          finalFocus={opener}
        />
      </SdkReady>
    </AccountDialogContext>
  );
}
