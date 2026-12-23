"use client";

import type { LocalePreference } from "@taskmigo/foundation/locale";
import { useSDK } from "@taskmigo/sdk-react";
import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";

import { themeColorPreference } from "#/app/_layouts/workspace/display-preferences.ts";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";

/// Brings this browser in line with the account settings, for example after signing in on a new device.
export function AccountSettingsSync({
  preference,
  setLanguage,
}: {
  preference: LocalePreference;
  setLanguage: (language: LocalePreference) => Promise<void>;
}) {
  const sdk = useSDK();

  const settings = useQuery({
    queryKey: ["account", "settings"],
    queryFn: async ({ signal }) => unwrapSdkResult(await sdk.accountSettings.get({ signal })).data,
    retry: false,
  });

  const account = settings.data;

  useEffect(() => {
    if (account) {
      themeColorPreference.store(account.themeColor);
    }
  }, [account]);

  useEffect(() => {
    if (account && account.language !== preference) {
      void setLanguage(account.language).catch(() => {});
    }
  }, [account, preference, setLanguage]);

  return <></>;
}
