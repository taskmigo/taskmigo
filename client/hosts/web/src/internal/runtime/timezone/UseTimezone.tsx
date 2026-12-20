"use client";

import { useQuery } from "@tanstack/react-query";
import { useFormatter, useTranslations } from "next-intl";
import { useCallback } from "react";
import { convertTimeZone, fetchTimeZonePreference, wallTimeDate } from "./timezone-api";

export const timeZonePreferenceKey = ["account", "timezone"] as const;

export function useTimeZonePreference() {
  return useQuery({
    queryKey: timeZonePreferenceKey,
    queryFn: ({ signal }) => fetchTimeZonePreference(signal),
    gcTime: 0,
  });
}

/** One request per page or property group, never one per display cell. */
export function useTimeZoneInstants(values: (string | undefined | null)[], pinnedZone?: string) {
  const preference = useTimeZonePreference();
  const zone = pinnedZone ?? preference.data?.effectiveTimeZone;

  const instants = [
    ...new Set(values.filter((value): value is string => typeof value === "string" && !!value)),
  ].toSorted();

  const resource = useQuery({
    queryKey: ["timezone", "instants", zone, preference.data?.tzdbVersion, instants],
    enabled: !!zone && instants.length > 0,
    gcTime: 0,
    queryFn: async ({ signal }) => {
      if (!zone) {
        throw new Error("Time zone is unavailable");
      }

      const results = await Promise.all(
        Array.from({ length: Math.ceil(instants.length / 500) }, (_, index) =>
          convertTimeZone(zone, { instants: instants.slice(index * 500, (index + 1) * 500) }, signal),
        ),
      );

      const converted = results.flatMap((result) => result.instants);

      return Object.fromEntries(instants.map((value, index) => [value, converted[index]]));
    },
  });

  return { zone, preference, resource };
}

export function useZonedTimestamp(values: (string | undefined | null)[]) {
  const { preference, resource } = useTimeZoneInstants(values);
  const format = useFormatter();
  const t = useTranslations("timezone");

  return useCallback(
    (value: string | undefined | null) => {
      if (!value) {
        return "—";
      }
      const resolved = resource.data?.[value];
      if (!resolved) {
        return preference.isError || resource.isError ? t("unavailable") : t("loading");
      }

      return (
        <>
          {format.dateTime(wallTimeDate(resolved.localTime), {
            dateStyle: "medium",
            timeStyle: "short",
            timeZone: "UTC",
          })}{" "}
          <span className="text-muted-foreground">(UTC{resolved.offset})</span>
        </>
      );
    },
    [format, preference.isError, resource.data, resource.isError, t],
  );
}
