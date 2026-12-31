// @module-tag feature/general
// @module-tag feature/ticket-fields
// @module-tag feature/ticket-types

import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { enterLocal, entryText, readLocal, sameEntry } from "./local-date-time.ts";
import { localTime, offsetAt, utc, type TimeZoneRules } from "@taskmigo/foundation/time-zone";

const file = new URL(
  "../../../../../../../server/modules/identity/src/main/resources/io/taskmigo/identity/user/time-zones.txt",
  import.meta.url,
);

/** The rules that the server sends, from the file it reads them from. */
const zones = new Map<string, TimeZoneRules>(
  readFileSync(file, "utf8")
    .trim()
    .split("\n")
    .slice(1)
    .map((line) => {
      const [name = "", , rules = ""] = line.split("\t");
      const [initial, ...changes] = rules.split(" ");

      return [
        name,
        {
          name,
          initialOffset: Number(initial),
          changes: changes.map((change) => {
            const [at, offset] = change.split(":");

            return { at: Number(at), offset: Number(offset) };
          }),
        },
      ];
    }),
);

function zone(name: string): TimeZoneRules {
  const rules = zones.get(name);
  if (!rules) {
    throw new Error("Unknown time zone " + name);
  }

  return rules;
}

const newYork = zone("America/New_York");

describe("an entered date and time", { meta: { requirement: ["GENERAL-FR-0005"] } }, () => {
  test.each([
    ["America/New_York", "2026-07-01T09:30", "2026-07-01T13:30:00.000Z"],
    ["America/New_York", "2026-12-20T09:30", "2026-12-20T14:30:00.000Z"],
    ["Asia/Kathmandu", "2026-12-20T03:00", "2026-12-19T21:15:00.000Z"],
    ["Asia/Ho_Chi_Minh", "2026-12-20T09:30:07.25", "2026-12-20T02:30:07.250Z"],
    ["Asia/Ho_Chi_Minh", "2150-01-01T00:00", "2149-12-31T17:00:00.000Z"],
    ["America/New_York", "1880-01-01T00:00", "1880-01-01T04:56:02.000Z"],
  ])(
    "in %s, %s means %s",
    { meta: { testcase: ["GENERAL-TC-0049:Km9diT-U", "GENERAL-TC-0054:lqSTRUI6"] } },
    (name, text, at) => {
      expect(readLocal(zone(name), text)).toEqual({ kind: "instant", at });
      expect(entryText(zone(name), at)).toBe(text);
    },
  );

  test.each([
    ["America/New_York", "2026-03-08", ["01:59", "02:00", "02:59", "03:00"]],
    ["Australia/Lord_Howe", "2026-10-04", ["01:59", "02:00", "02:29", "02:30"]],
  ])(
    "in %s, the skipped time of %s does not exist, from the first to the last minute",
    { meta: { requirement: ["GENERAL-AC-0010"], testcase: ["GENERAL-TC-0050:k7FzTga4"] } },
    (name, date, times) => {
      expect(times.map((time) => readLocal(zone(name), `${date}T${time}`).kind)).toEqual([
        "instant",
        "skipped",
        "skipped",
        "instant",
      ]);
    },
  );

  test(
    "a skipped time names the jump, also of a whole day",
    { meta: { testcase: ["GENERAL-TC-0050:k7FzTga4"] } },
    () => {
      expect(readLocal(newYork, "2026-03-08T02:30")).toEqual({
        kind: "skipped",
        from: new Date("2026-03-08T02:00Z"),
        to: new Date("2026-03-08T03:00Z"),
      });

      expect(readLocal(zone("Pacific/Apia"), "2011-12-30T12:00")).toEqual({
        kind: "skipped",
        from: new Date("2011-12-30T00:00Z"),
        to: new Date("2011-12-31T00:00Z"),
      });
    },
  );

  test.each([
    ["America/New_York", "2026-11-01", ["00:59", "01:00", "01:59", "02:00"]],
    ["Australia/Lord_Howe", "2026-04-05", ["01:29", "01:30", "01:59", "02:00"]],
  ])(
    "in %s, the repeated time of %s has two meanings, from the first to the last minute",
    { meta: { requirement: ["GENERAL-AC-0011"], testcase: ["GENERAL-TC-0051:GGH6490U"] } },
    (name, date, times) => {
      expect(times.map((time) => readLocal(zone(name), `${date}T${time}`).kind)).toEqual([
        "instant",
        "repeated",
        "repeated",
        "instant",
      ]);
    },
  );

  test(
    "the earlier of two meanings comes first",
    { meta: { requirement: ["GENERAL-AC-0011"], testcase: ["GENERAL-TC-0051:GGH6490U"] } },
    () => {
      expect(readLocal(newYork, "2026-11-01T01:30")).toEqual({
        kind: "repeated",
        choices: [
          { offset: -14_400, at: "2026-11-01T05:30:00.000Z" },
          { offset: -18_000, at: "2026-11-01T06:30:00.000Z" },
        ],
      });
    },
  );

  test("local conversion matches server offsets at every transition", () => {
    const wrong: string[] = [];
    for (const rules of zones.values()) {
      for (const { at } of rules.changes) {
        for (const delta of [-1, 0, 1]) {
          const instant = new Date(at * 1000 + delta);
          if (localTime(rules, instant).getTime() !== instant.getTime() + offsetAt(rules, instant) * 1000) {
            wrong.push(rules.name + " " + instant.toISOString());
          }
        }
      }
    }
    expect(wrong).toEqual([]);
  });

  test(
    "in every time zone, a moment that is shown and entered again is the same moment",
    { meta: { testcase: ["GENERAL-TC-0051:GGH6490U", "GENERAL-TC-0052:lhf3vY8E"] } },
    () => {
      expect(zones.size).toBeGreaterThan(400);
      const wrong: string[] = [];
      for (const rules of [...zones.values(), utc]) {
        for (const { at } of rules.changes) {
          for (const second of [at - 86_400, at - 1800, at - 1, at, at + 1799, at + 86_400]) {
            const instant = new Date(second * 1000).toISOString();
            const meaning = readLocal(rules, entryText(rules, instant));

            const found =
              meaning.kind === "instant"
                ? meaning.at === instant
                : meaning.kind === "repeated" && meaning.choices.some((choice) => choice.at === instant);

            if (!found) {
              wrong.push(rules.name + " " + instant);
            }
          }
        }
      }

      expect(wrong).toEqual([]);
    },
  );

  test.each([
    "T",
    "2026-03-08T",
    "T09:30",
    "2026-02-29T09:30",
    "2026-02-30T09:30",
    "12026-03-08T09:30",
    "2026-03-08T24:00",
    "2026-03-08T24:30",
    "0000-01-01T24:00",
    "0099-12-31T24:00",
  ])("“%s” is incomplete", (text) => {
    expect(readLocal(newYork, text)).toEqual({ kind: "incomplete" });
  });

  test.each(["0000-02-29T12:34", "0099-12-31T23:59", "2000-02-29T12:34", "9999-12-31T23:59"])(
    "parses valid UTC date %s without changing its year",
    (text) => {
      const meaning = readLocal(utc, text);
      expect(meaning).toEqual({ kind: "instant", at: text + ":00.000Z" });
    },
  );
});

describe("changing a date and time", { meta: { requirement: ["GENERAL-FR-0005"] } }, () => {
  const later = "2026-11-01T06:30:00.000Z";

  test.each([
    ["an empty value", "", "", "", ""],
    ["a date without a time", "", "2026-11-01", "", "2026-11-01T"],
    ["a time without a date", later, "", "01:30", "T01:30"],
    ["a repeated time before the choice", "", "2026-11-01", "01:30", "2026-11-01T01:30"],
    ["another repeated time of that day after the choice", later, "2026-11-01", "01:45", "2026-11-01T06:45:00.000Z"],
    ["a time of that day that occurs once", later, "2026-11-01", "00:30", "2026-11-01T04:30:00.000Z"],
    ["the repeated time of another year", later, "2027-11-07", "01:30", "2027-11-07T01:30"],
    [
      "a repeated time after one that occurs once",
      "2026-11-01T04:30:00.000Z",
      "2026-11-01",
      "01:30",
      "2026-11-01T01:30",
    ],
  ])("%s", (_, previous, date, time, entry) => {
    expect(enterLocal(newYork, previous, date, time)).toBe(entry);
  });

  test(
    "the same moment in another precision or offset is the same entry",
    { meta: { testcase: ["TICKET-SCREENS-TC-0150:6bu0zyk4"] } },
    () => {
      expect(sameEntry("2026-12-20T02:30:00Z", "2026-12-20T09:30:00.000+07:00")).toBe(true);
      expect(sameEntry("2026-12-20T02:30:00.123456Z", "2026-12-20T02:30:00.123Z")).toBe(true);
      expect(sameEntry("2026-11-01T05:30:00Z", later)).toBe(false);
      expect(sameEntry("2026-11-01T01:30", "2026-11-01T01:30:00Z")).toBe(false);
    },
  );
});
