import { DateTime } from "luxon";
import { localTime, offsetAt, type TimeZoneRules } from "@taskmigo/foundation/time-zone";

/**
 * What a person entered as a date and time, as one string:
 * - an instant, such as `2026-12-20T02:30:00.000Z`, once the meaning is clear;
 * - otherwise the text as entered, such as `2026-03-08T02:30` or `2026-03-08T`: it is incomplete, does not exist in the
 *   time zone, or occurs twice there and waits for a choice;
 * - an empty string without a value.
 */
export type DateTimeEntry = string;

/** A date or a time of which only a part is typed, so that neither can be read. */
export const halfTyped: DateTimeEntry = "T";

/** The last instant whose text has a year with four digits, as the server and the inputs expect. */
export const latestInstant = "9999-12-31T23:59:59.999Z";

export type LocalMeaning =
  | { kind: "incomplete" }
  | { kind: "instant"; at: string }
  /** The clocks jump over this time, from the local time `from` to `to`. */
  | { kind: "skipped"; from: Date; to: Date }
  /** The clocks go back over this time. The earlier moment comes first. */
  | { kind: "repeated"; choices: { offset: number; at: string }[] };

const localText = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?$/;
// No change of an offset, and no offset itself, reaches further than this.
const reach = 2 * 24 * 3600;

/** The moments a local time can mean, by the rules of the server. */
export function readLocal(rules: TimeZoneRules, text: string): LocalMeaning {
  // Luxon normalizes 24:00 incorrectly for years below 100, so reject it before parsing.
  const parsed =
    localText.test(text) && Number(text.slice(11, 13)) < 24 ? DateTime.fromISO(text, { zone: "utc" }) : undefined;

  if (!parsed?.isValid || parsed.toISODate() !== text.slice(0, 10)) {
    return { kind: "incomplete" };
  }
  const local = parsed.toMillis();

  const near = rules.changes.filter(({ at }) => Math.abs(at - local / 1000) <= reach);
  const before = offsetAt(rules, new Date(local - reach * 1000));

  const [first, ...others] = [...new Set([before, ...near.map(({ offset }) => offset)])]
    .toSorted((a, b) => b - a)
    .map((offset) => ({ offset, instant: new Date(local - offset * 1000) }))
    .filter(({ offset, instant }) => offsetAt(rules, instant) === offset)
    .map(({ offset, instant }) => ({ offset, at: instant.toISOString() }));

  if (first) {
    return others.length > 0 ? { kind: "repeated", choices: [first, ...others] } : { kind: "instant", at: first.at };
  }

  for (const { at, offset } of near) {
    const from = (at + offsetAt(rules, new Date(at * 1000 - 1))) * 1000;
    const to = (at + offset) * 1000;
    if (from <= local && local < to) {
      return { kind: "skipped", from: new Date(from), to: new Date(to) };
    }
  }

  throw new Error("The rules of " + rules.name + " give no meaning to " + text + ".");
}

export function isInstant(entry: DateTimeEntry): boolean {
  return /T.*(?:Z|[+-]\d{2}:\d{2})$/.test(entry) && !Number.isNaN(Date.parse(entry));
}

/** The text of an entry in the time zone, with seconds and fractions only when there are some. */
export function entryText(rules: TimeZoneRules, entry: DateTimeEntry): string {
  if (!isInstant(entry)) {
    return entry;
  }

  const local = DateTime.fromJSDate(localTime(rules, new Date(entry)), { zone: "utc" });

  return (
    local
      .toISO({ includeOffset: false, suppressMilliseconds: true, suppressSeconds: true })
      ?.replace(/(\.\d*?[1-9])0+$/, "$1") ?? entry
  );
}

/** The choices of an entry whose time occurs twice, also after one was chosen. */
export function choicesOf(rules: TimeZoneRules, entry: DateTimeEntry) {
  const meaning = readLocal(rules, entryText(rules, entry));

  return meaning.kind === "repeated" ? meaning.choices : [];
}

/**
 * The entry for a date and a time. The offset of `chosen`, the last entry that occurs twice, stays for other times of
 * that day that occur twice.
 */
export function enterLocal(rules: TimeZoneRules, chosen: DateTimeEntry, date: string, time: string): DateTimeEntry {
  if (!date && !time) {
    return "";
  }

  const text = date + "T" + time;
  const meaning = readLocal(rules, text);
  if (meaning.kind === "instant") {
    return meaning.at;
  }

  const sameDay = entryText(rules, chosen).startsWith(date);
  if (meaning.kind === "repeated" && sameDay && isInstant(chosen) && choicesOf(rules, chosen).length > 0) {
    const kept = offsetAt(rules, new Date(chosen));

    return meaning.choices.find(({ offset }) => offset === kept)?.at ?? text;
  }

  return text;
}

/** Whether two entries mean the same, so that a stored instant is never rewritten in another precision. */
export function sameEntry(one: DateTimeEntry, other: DateTimeEntry): boolean {
  return one === other || (isInstant(one) && isInstant(other) && Date.parse(one) === Date.parse(other));
}
