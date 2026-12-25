"use client";

import { useSDK } from "@taskmigo/sdk-react";
import { useQuery } from "@tanstack/react-query";
import { useFormatter } from "next-intl";
import { createContext, use, useState } from "react";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { useAccountSettings } from "../account-settings-queries.ts";
import { localTime, offsetAt, offsetText, utc, type TimeZoneRules } from "./time-zone-rules.ts";

/** The time zone of an open form, without rules while they load or when they could not be read. */
export type FormTimeZone =
  | { state: "ready"; rules: TimeZoneRules }
  | { state: "loading" | "unreadable"; rules?: undefined };

/** Every time inside it shows in the time zone of the form, also when the account's changes meanwhile. */
export const FormTimeZoneContext = createContext<FormTimeZone | undefined>(undefined);

/**
 * Fixes the time zone of a form from the moment it has a date and time field, so that a change in the account never
 * gives another meaning to what was entered. Call it where the entered values live.
 */
export function useFormTimeZone(hasDateTime: boolean): FormTimeZone {
  const { data: account, isError } = useAccountSettings();
  const [fixed, setFixed] = useState<FormTimeZone>();

  const current: FormTimeZone = account
    ? { state: "ready", rules: account.timeZoneRules }
    : { state: isError ? "unreadable" : "loading" };

  if (hasDateTime && !fixed && current.rules) {
    setFixed(current);
  }

  return fixed ?? current;
}

/** The rules that times are shown with: nothing while they load, and UTC when they cannot be read. */
export function useTimeZoneRules(): TimeZoneRules | undefined {
  const form = use(FormTimeZoneContext);
  const { data: account, isError } = useAccountSettings();

  return form?.rules ?? account?.timeZoneRules ?? (isError ? utc : undefined);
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
