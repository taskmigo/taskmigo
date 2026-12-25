import { accountSettingsKey, useChangeAccountSettings } from "#/features/account/account-settings-queries.ts";
import type { AccountSettings, AccountSettingsChange } from "@taskmigo/protocol";
import { useMutationState } from "@tanstack/react-query";
import { themeColorPreference, usePreference } from "./display-preferences.ts";

/** The latest choice, also when it was made in a menu that is closed by now. */
function useLatestChoice() {
  const changes = useMutationState({
    filters: { mutationKey: accountSettingsKey },
    select: ({ state }) => ({
      color: (state.variables as AccountSettingsChange | undefined)?.themeColor,
      status: state.status,
      error: state.error,
    }),
  });

  return changes.findLast(({ color }) => color);
}

/** #681: the choice while it is being saved, then the color of the account, which a refused choice never changed. */
export function useThemeColor(): AccountSettings["themeColor"] {
  const saved = usePreference(themeColorPreference);
  const latest = useLatestChoice();

  return latest?.status === "pending" && latest.color ? latest.color : saved;
}

export function useChooseThemeColor() {
  const { mutate } = useChangeAccountSettings();
  const saved = usePreference(themeColorPreference);
  const latest = useLatestChoice();

  return {
    choose: (themeColor: AccountSettings["themeColor"]) => mutate({ themeColor }),
    error: latest?.status === "error" && latest.color !== saved ? latest.error : undefined,
  };
}
