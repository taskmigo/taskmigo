import type { TimeZoneOption, UserSettings } from "../../../generated/models.js";

const hour = 3600;

/** The clock changes of New York in 2026, for entering times. Every other place keeps one offset. */
const newYorkChanges = [
  { at: Date.parse("2026-03-08T07:00:00Z") / 1000, offset: -4 * hour },
  { at: Date.parse("2026-11-01T06:00:00Z") / 1000, offset: -5 * hour },
];

const zones = [
  { name: "America/New_York", formerNames: ["US/Eastern"], offset: -5 * hour },
  { name: "Asia/Ho_Chi_Minh", formerNames: ["Asia/Saigon"], offset: 7 * hour },
  { name: "Asia/Kathmandu", formerNames: ["Asia/Katmandu"], offset: 5.75 * hour },
  { name: "Asia/Kolkata", formerNames: ["Asia/Calcutta"], offset: 5.5 * hour },
  { name: "Asia/Tokyo", formerNames: ["Japan"], offset: 9 * hour },
  { name: "Europe/Berlin", formerNames: [], offset: hour },
  { name: "Europe/London", formerNames: ["GB"], offset: 0 },
  { name: "UTC", formerNames: ["Etc/UTC"], offset: 0 },
] satisfies TimeZoneOption[];

export const timeZones: readonly TimeZoneOption[] = zones;

/** The settings of an account that chose the time zone, or none yet. */
export function settingsWith(timeZone: string | null): Omit<UserSettings, "timeZone"> & { timeZone: string | null } {
  const zone = zones.find(({ name }) => name === timeZone);

  return {
    language: "provider",
    themeColor: "indigo",
    commentOrder: "desc",
    discussionOrder: "desc",
    timeZone,
    timeZoneRules: {
      name: zone?.name ?? "UTC",
      initialOffset: zone?.offset ?? 0,
      changes: zone?.name === "America/New_York" ? newYorkChanges : [],
    },
  };
}
