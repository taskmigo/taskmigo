"use client";

import { createContext, use } from "react";

/** Opens the Account dialog; closing it gives focus back to the opener. */
export const AccountDialogContext = createContext<((opener: HTMLElement | null) => void) | undefined>(undefined);

export function useOpenAccount() {
  const open = use(AccountDialogContext);

  if (!open) {
    throw new Error("Account dialog is unavailable");
  }

  return open;
}
