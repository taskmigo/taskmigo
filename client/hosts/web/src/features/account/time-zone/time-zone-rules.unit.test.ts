import { describe, expect, test } from "vitest";
import { matchesTimeZone, timeZonesByName } from "./time-zone-options.ts";
import { localTime, offsetAt, offsetText, utc } from "./time-zone-rules.ts";
import { Features } from "../../../../../../test/tags";

const hour = 3600;
const at = (instant: string) => Date.parse(instant) / 1000;

const newYork = {
  name: "America/New_York",
  initialOffset: -17_762,
  changes: [
    { at: at("1883-11-18T17:00:00Z"), offset: -5 * hour },
    { at: at("2026-03-08T07:00:00Z"), offset: -4 * hour },
    { at: at("2026-11-01T06:00:00Z"), offset: -5 * hour },
  ],
};

describe("time zone rules", { tags: [Features.General], meta: { requirement: ["GENERAL-FR-0004"] } }, () => {
  test.each([
    ["1883-11-18T16:59:59Z", -17_762],
    ["1883-11-18T17:00:00Z", -5 * hour],
    ["2026-03-08T06:59:59.999Z", -5 * hour],
    ["2026-03-08T07:00:00Z", -4 * hour],
    ["2026-11-01T06:00:00Z", -5 * hour],
    ["2090-07-01T00:00:00Z", -5 * hour],
  ])("the offset at %s is %i seconds", { meta: { testcase: ["GENERAL-TC-0028:GajghoKP"] } }, (instant, offset) => {
    expect(offsetAt(newYork, new Date(instant))).toBe(offset);
  });

  test(
    "a local time keeps the moment's own offset",
    { meta: { requirement: ["GENERAL-AC-0006"], testcase: ["GENERAL-TC-0028:GajghoKP"] } },
    () => {
      expect(localTime(newYork, new Date("2026-12-20T00:30:00Z")).toISOString()).toBe("2026-12-19T19:30:00.000Z");
      expect(localTime(utc, new Date("2026-12-20T00:30:00Z")).toISOString()).toBe("2026-12-20T00:30:00.000Z");
    },
  );

  test.each([
    [0, "UTC+00:00"],
    [7 * hour, "UTC+07:00"],
    [-3.5 * hour, "UTC-03:30"],
    [5.75 * hour, "UTC+05:45"],
    [-17_762, "UTC-04:56:02"],
  ])("%i seconds reads %s", { meta: { testcase: ["GENERAL-TC-0028:GajghoKP"] } }, (offset, text) => {
    expect(offsetText(offset)).toBe(text);
  });
});

describe("time zone search", { tags: [Features.General], meta: { requirement: ["WORKSPACE-UI-0004"] } }, () => {
  const saigon = { name: "Asia/Ho_Chi_Minh", formerNames: ["Asia/Saigon"], offset: 7 * hour };
  const tokyo = { name: "Asia/Tokyo", formerNames: ["Japan"], offset: 9 * hour };
  const portAuPrince = { name: "America/Port-au-Prince", formerNames: [], offset: -5 * hour };
  const stJohns = { name: "America/St_Johns", formerNames: ["Canada/Newfoundland"], offset: -3.5 * hour };
  const kathmandu = { name: "Asia/Kathmandu", formerNames: ["Asia/Katmandu"], offset: 5.75 * hour };

  test.each([
    ["", [saigon, tokyo, kathmandu]],
    ["asia", [saigon, tokyo, kathmandu]],
    ["Ho Chi Minh", [saigon]],
    ["ho_chi", [saigon]],
    ["Asia/Saigon", [saigon]],
    ["+7", [saigon]],
    ["utc+07:00", [saigon]],
    ["UTC +7", [saigon]],
    ["GMT+7", [saigon]],
    ["Hồ Chí Minh", [saigon]],
    ["+5:45", [kathmandu]],
    ["+0545", [kathmandu]],
    ["utc", []],
    ["paris", []],
  ])("“%s” finds the right places", { meta: { testcase: ["WORKSPACE-TC-0051:rVU1RcBA"] } }, (search, found) => {
    expect([saigon, tokyo, kathmandu].filter((option) => matchesTimeZone(option, search))).toEqual(found);
  });

  test.each([
    ["port au prince", [portAuPrince]],
    ["Port-au-Prince", [portAuPrince]],
    ["St. Johns", [stJohns]],
    ["-3:30", [stJohns]],
    ["GMT-5", [portAuPrince]],
  ])(
    "“%s” finds a name with a hyphen or an abbreviation, or an offset behind UTC",
    { meta: { testcase: ["WORKSPACE-TC-0061:I5oWoJ_N"] } },
    (search, found) => {
      expect([portAuPrince, stJohns].filter((option) => matchesTimeZone(option, search))).toEqual(found);
    },
  );

  test("a device is recognized by a current or a former name", { meta: { requirement: ["GENERAL-AC-0007"] } }, () => {
    const zones = timeZonesByName([tokyo, saigon]);

    expect(zones.get("Asia/Ho_Chi_Minh")).toBe(saigon);
    expect(zones.get("Asia/Saigon")).toBe(saigon);
    expect(zones.get("Etc/GMT-7")).toBeUndefined();
  });
});
