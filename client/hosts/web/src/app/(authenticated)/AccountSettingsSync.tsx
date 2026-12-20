"use client";

import type { LocalePreference } from "@taskmigo/foundation/locale";
import { useEffect } from "react";

import { themeColorPreference } from "#/app/_layouts/workspace/theme-color.ts";
import { fetchAccountSettings } from "#/internal/runtime/settings/account-settings.ts";
import { setLanguage } from "#/internal/server/i18n/set-language.ts";

/// Brings this browser in line with the account settings, for example after signing in on a new device.
export function AccountSettingsSync({ preference }: { preference: LocalePreference }) {
  useEffect(() => {
    const controller = new AbortController();

    fetchAccountSettings(controller.signal)
      .then((account) => {
        if (account?.themeColor !== undefined) {
          themeColorPreference.store(account.themeColor);
        }

        return account?.language !== undefined && account.language !== preference
          ? setLanguage(account.language)
          : Promise.resolve();
      })
      .catch(() => {});

    return () => controller.abort();
  }, [preference]);

  return <></>;
}
