"use client";

import { useSDK } from "@taskmigo/sdk-react";
import { useQuery } from "@tanstack/react-query";
import { useFormatter } from "next-intl";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { useAccountSettings } from "../account-settings-queries.ts";
import { localTime, offsetAt, offsetText, utc, type TimeZoneRules } from "./time-zone-rules.ts";

/** The rules of the account's time zone: nothing while they load, and UTC when they cannot be read. */
export function useTimeZoneRules(): TimeZoneRules | undefined {
  const { data: account, isError } = useAccountSettings();

  return account?.timeZoneRules ?? (isError ? utc : undefined);
}

/** Every time zone the server supports. It loads again for each new reader, so the offsets are those of that moment. */
export function useTimeZones(enabled: boolean) {
  const sdk = useSDK();

  return useQuery({
    queryKey: ["account", "timeZones"],
    enabled,
    gcTime: 0,
    retry: false,
    queryFn: async ({ signal }) => unwrapSdkResult(await sdk.accountSettings.timeZones({ signal })).data,
  });
}

const dateOnly = { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" } as const;
const minutes = { ...dateOnly, hour: "2-digit", minute: "2-digit", hourCycle: "h23" } as const;
const seconds = { ...minutes, second: "2-digit" } as const;

/** Whether to write seconds. "auto" writes them only when there are some, for values that a person entered. */
export type Precision = boolean | "auto";

/** Writes instants in the account's time zone, or nothing while its rules load. */
export function useLocalTime() {
  const rules = useTimeZoneRules();
  const format = useFormatter();

  if (!rules) {
    return;
  }

  return {
    date: (instant: Date) => format.dateTime(localTime(rules, instant), dateOnly),
    time: (instant: Date, precise: Precision) => {
      const local = localTime(rules, instant);
      const withSeconds = precise === "auto" ? local.getUTCSeconds() !== 0 : precise;

      return format.dateTime(local, withSeconds ? seconds : minutes);
    },
    offset: (instant: Date) => `(${offsetText(offsetAt(rules, instant))})`,
  };
}

/** The same as text, for sentences. The ellipsis stands in until the rules load. */
export function useInstantText(precise: Precision = false) {
  const local = useLocalTime();

  return (at: string) => {
    const instant = new Date(at);

    return local ? `${local.time(instant, precise)} ${local.offset(instant)}` : "…";
  };
}
