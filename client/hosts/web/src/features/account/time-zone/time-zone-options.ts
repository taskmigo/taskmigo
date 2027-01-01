import type { TimeZoneOption } from "@taskmigo/protocol";
import { offsetText } from "@taskmigo/foundation/time-zone";

export function timeZoneLabel({ name, offset }: Pick<TimeZoneOption, "name" | "offset">) {
  return `${name} (${offsetText(offset)})`;
}

/** Leaves out what people write differently: case, accents, separators, and "GMT" or a space before an offset. */
const plain = (text: string) =>
  text
    .normalize("NFD")
    .replaceAll(/\p{M}/gu, "")
    .toLowerCase()
    .replaceAll("đ", "d")
    .replaceAll(":", "")
    // A hyphen separates words, but it is the sign of an offset.
    .replaceAll(/[/_.\s]+|(?<=[a-z])-(?=[a-z])/g, " ")
    .trim()
    .replace(/^(?:gmt|utc) ?(?=[+-])/, "utc");

/** Finds a time zone by city, region, current or former name, or offset, such as `ho chi minh`, `saigon` or `+7`. */
export function matchesTimeZone(option: TimeZoneOption, search: string): boolean {
  const term = plain(search);
  const offset = offsetText(option.offset);
  // Every offset starts with "UTC", so that word alone finds only the zone. "UTC+07:00" is also found as "+7".
  const offsets = /[+\d-]/.test(term) ? [offset, offset.replace(/([+-])0/, "$1")] : [];

  return plain([option.name, ...option.formerNames, ...offsets].join("|")).includes(term);
}

/** The options by current and former name, to look up what a device reports. A technical name is not among them. */
export function timeZonesByName(options: readonly TimeZoneOption[]): ReadonlyMap<string, TimeZoneOption> {
  return new Map(options.flatMap((option) => [option.name, ...option.formerNames].map((name) => [name, option])));
}
