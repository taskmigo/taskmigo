"use client";

import type { LocalePreference } from "@taskmigo/foundation/locale";
import { useEffect } from "react";

import { fetchAccountLanguage } from "#/internal/runtime/i18n/account-language.ts";
import { setLanguage } from "#/internal/server/i18n/set-language.ts";

/// Brings this browser's language in line with the account setting, for example after signing in on a new device.
export function AccountLanguageSync({ preference }: { preference: LocalePreference }) {
  useEffect(() => {
    const controller = new AbortController();

    fetchAccountLanguage(controller.signal)
      .then((account) => (account !== undefined && account !== preference ? setLanguage(account) : Promise.resolve()))
      .catch(() => {});

    return () => controller.abort();
  }, [preference]);

  return <></>;
}
