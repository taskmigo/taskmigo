import type { SortOrder } from "@taskmigo/protocol";
import { useState } from "react";
import { useAccountSettings } from "./account-settings-queries.ts";

/**
 * The order a list is shown in: the temporary choice of this view, else the one saved in the account, else the
 * fallback. The temporary choice lives only as long as the view and is never saved.
 */
export function useSortOrder(setting: "commentOrder" | "discussionOrder", fallback: SortOrder) {
  const { data: account } = useAccountSettings();
  const [override, setOverride] = useState<SortOrder>();
  const saved = account?.[setting] ?? fallback;

  return { order: override ?? saved, saved, setOverride };
}
