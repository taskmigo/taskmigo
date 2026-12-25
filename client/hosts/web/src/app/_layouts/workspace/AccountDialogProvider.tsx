"use client";

import type { LocalePreference } from "@taskmigo/foundation/locale";
import { useDialogs } from "@taskmigo/ui/Dialogs";
import { useCallback, type ReactNode } from "react";
import { AccountDialog } from "#/features/account/AccountDialog.tsx";
import { AccountDialogContext } from "./account-dialog-context.ts";

/** Opens the Account dialog from here, so it outlives the menu or drawer that asked for it. */
export function AccountDialogProvider({
  name,
  languagePreference,
  children,
}: {
  name: string;
  languagePreference: LocalePreference;
  children: ReactNode;
}) {
  const { open } = useDialogs();

  const openAccount = useCallback(
    (opener: HTMLElement | null) =>
      void open(AccountDialog, { name, languagePreference, finalFocus: { current: opener } }),
    [open, name, languagePreference],
  );

  return <AccountDialogContext value={openAccount}>{children}</AccountDialogContext>;
}
