import { DateTime, Zone, type ZoneOffsetFormat } from "luxon";

export interface TimeZoneRules {
  name: string;
  initialOffset: number;
  changes: { at: number; offset: number }[];
}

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

/** Luxon zone backed by the rules returned by the server, not the device's time zone database. */
export class ServerTimeZone extends Zone {
  constructor(readonly rules: TimeZoneRules) {
    super();
  }

  override get type() {
    return "taskmigo";
  }
  override get name() {
    return this.rules.name;
  }
  override get isUniversal() {
    return this.rules.changes.length === 0;
  }
  override get isValid() {
    return true as const;
  }
  override offset(ts: number) {
    return offsetAt(this.rules, new Date(ts)) / 60;
  }
  override offsetName(ts: number) {
    return offsetText(offsetAt(this.rules, new Date(ts)));
  }
  override formatOffset(ts: number, format: ZoneOffsetFormat) {
    const seconds = offsetAt(this.rules, new Date(ts));
    const sign = seconds < 0 ? "-" : "+";
    const absolute = Math.abs(seconds);
    const hours = Math.floor(absolute / 3600);
    const minutes = Math.floor(absolute / 60) % 60;
    const remainder = absolute % 60;
    const h = format === "narrow" ? String(hours) : String(hours).padStart(2, "0");
    const m = String(minutes).padStart(2, "0");
    const s = remainder ? String(remainder).padStart(2, "0") : "";
    if (format === "narrow" && !minutes && !remainder) {
      return sign + h;
    }
    const separator = format === "techie" ? "" : ":";

    return sign + h + separator + m + (s ? separator + s : "");
  }
  override equals(other: Zone) {
    return other instanceof ServerTimeZone && other.rules === this.rules;
  }
}

const zones = new WeakMap<TimeZoneRules, ServerTimeZone>();
export function serverTimeZone(rules: TimeZoneRules): ServerTimeZone {
  let zone = zones.get(rules);
  if (!zone) {
    zone = new ServerTimeZone(rules);
    zones.set(rules, zone);
  }

  return zone;
}

/** The local time as a Date whose UTC fields carry it, to be formatted with `timeZone: "UTC"`. */
export function localTime(rules: TimeZoneRules, instant: Date): Date {
  return DateTime.fromJSDate(instant, { zone: serverTimeZone(rules) })
    .setZone("utc", { keepLocalTime: true })
    .toJSDate();
}

/** An offset such as `UTC+07:00`. Offsets from before standard time can have seconds. */
export function offsetText(offset: number): string {
  const total = Math.abs(offset);

  const parts = [Math.floor(total / 3600), Math.floor(total / 60) % 60, ...(total % 60 ? [total % 60] : [])].map(
    (part) => String(part).padStart(2, "0"),
  );

  return "UTC" + (offset < 0 ? "-" : "+") + parts.join(":");
}
