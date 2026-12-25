import type { AccountSettings } from "@taskmigo/protocol";

export type TimeZoneRules = AccountSettings["timeZoneRules"];

export const utc: TimeZoneRules = { name: "UTC", initialOffset: 0, changes: [] };

/**
 * The UTC offset in seconds at an instant, from the server's rules. The rules of the browser are never used, because
 * they can be older or miss the zone.
 */
export function offsetAt({ initialOffset, changes }: TimeZoneRules, instant: Date): number {
  const second = Math.floor(instant.getTime() / 1000);
  let low = 0;
  let high = changes.length;

  while (low < high) {
    const middle = (low + high) >> 1;

    if ((changes[middle]?.at ?? 0) <= second) {
      low = middle + 1;
    } else {
      high = middle;
    }
  }

  return changes[low - 1]?.offset ?? initialOffset;
}

/** The local time as a Date whose UTC fields carry it, to be formatted with `timeZone: "UTC"`. */
export function localTime(rules: TimeZoneRules, instant: Date): Date {
  return new Date(instant.getTime() + offsetAt(rules, instant) * 1000);
}

/** An offset such as `UTC+07:00`. Offsets from before standard time can have seconds. */
export function offsetText(offset: number): string {
  const total = Math.abs(offset);

  const parts = [Math.floor(total / 3600), Math.floor(total / 60) % 60, ...(total % 60 ? [total % 60] : [])].map(
    (part) => String(part).padStart(2, "0"),
  );

  return "UTC" + (offset < 0 ? "-" : "+") + parts.join(":");
}
