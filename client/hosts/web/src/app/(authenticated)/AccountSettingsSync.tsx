"use client";

import type { LocalePreference } from "@taskmigo/foundation/locale";
import { Settings } from "luxon";
import { useEffect } from "react";

import { setThemeColor } from "#/app/_layouts/workspace/display-preferences.ts";
import { useAccountSettings } from "#/features/account/account-settings-queries.ts";
import { serverTimeZone } from "@taskmigo/foundation/time-zone";

/// Brings this browser in line with the account settings, after a change and after signing in on a new device.
export function AccountSettingsSync({
  preference,
  setLanguage,
}: {
  preference: LocalePreference;
  setLanguage: (language: LocalePreference) => Promise<void>;
}) {
  const { data: account } = useAccountSettings();

  useEffect(() => {
    Settings.defaultZone = account?.timeZoneRules ? serverTimeZone(account.timeZoneRules) : "utc";

    return () => {
      Settings.defaultZone = "system";
    };
  }, [account?.timeZoneRules]);

  useEffect(() => {
    if (account) {
      setThemeColor(account.themeColor);
    }
  }, [account]);

  useEffect(() => {
    if (account && account.language !== preference) {
      void setLanguage(account.language).catch(() => {});
    }
  }, [account, preference, setLanguage]);

  return <></>;
}
