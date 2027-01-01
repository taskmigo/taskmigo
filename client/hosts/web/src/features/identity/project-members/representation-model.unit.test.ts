import type { AffiliationRecord, ProjectRepresentation } from "@taskmigo/protocol";
import { describe, expect, test } from "vitest";
import { contains, effectOnRepresentations } from "../organization-access/affiliation-model.ts";
import {
  endingMembership,
  representationProblem,
  suggestedDays,
  suggestedOrganization,
} from "./representation-model.ts";
import { Features } from "../../../../../../test/tags";

const membership = (startDate: string, endDate?: string): AffiliationRecord => ({
  id: `membership-${startDate}`,
  startDate,
  endDate,
  state: "CURRENT",
  version: 0,
});

const west: ProjectRepresentation = {
  id: "west-record",
  membershipId: "membership-2026-03-01",
  organizationId: "west",
  startDate: "2026-04-01",
  endDate: "2026-04-30",
  state: "ENDED",
  version: 0,
};

const values = (startDate: string, endDate = "", organizationId = "west") => ({ organizationId, startDate, endDate });

describe("representation days", { tags: [Features.Organizations, Features.People] }, () => {
  test("days without an end fit only a membership without one", () => {
    expect(contains(membership("2026-03-01"), { startDate: "2026-03-01" })).toBe(true);
    expect(contains(membership("2026-03-01", "2026-06-30"), { startDate: "2026-03-01" })).toBe(false);
  });

  test("a representation needs one membership with all its days", () => {
    const memberships = [membership("2026-07-01"), membership("2026-03-01", "2026-06-30")];

    expect(representationProblem(values("2026-06-30", "2026-07-01"), memberships, [])).toBe("outsideMembership");
    expect(representationProblem(values("2026-07-01"), memberships, [])).toBeUndefined();
  });

  test("one Organization shares no day, another one may", () => {
    const memberships = [membership("2026-03-01")];

    expect(representationProblem(values("2026-04-30"), memberships, [west])).toBe("overlaps");
    expect(representationProblem(values("2026-05-01"), memberships, [west])).toBeUndefined();
    expect(representationProblem(values("2026-04-01", "", "north"), memberships, [west])).toBeUndefined();
  });

  test("a representation stays in its own membership", () => {
    const memberships = [membership("2026-07-01"), membership("2026-03-01", "2026-06-30")];

    expect(representationProblem(values("2026-07-01", "2026-07-31"), memberships, [west], west, "2026-03-15")).toBe(
      "otherMembership",
    );
  });

  test("new days of a membership cut its representations, remove an upcoming one and leave a started one a day", () => {
    const current = membership("2026-03-01");
    const of = (startDate: string) => [{ membershipId: current.id, startDate }];
    const today = "2026-06-15";
    const untouched = { stranded: false, cut: false, removed: false };

    const effect = (days: { startDate: string; endDate?: string }, representations: ReturnType<typeof of>) =>
      effectOnRepresentations(current, days, representations, today);

    const untilToday = { startDate: "2026-03-01", endDate: "2026-06-15" };
    const untilApril = { startDate: "2026-03-01", endDate: "2026-04-01" };

    expect(effect(untilToday, of("2026-06-01"))).toEqual({ ...untouched, cut: true });
    expect(effect(untilApril, of("2026-06-01"))).toEqual({ ...untouched, stranded: true });
    expect(effect(untilToday, of("2026-07-01"))).toEqual({ ...untouched, removed: true });
    expect(effect({ startDate: "2026-02-01" }, of("2026-06-01"))).toEqual(untouched);

    expect(effectOnRepresentations(current, untilToday, [{ ...west, membershipId: "other" }], today)).toEqual(
      untouched,
    );
  });

  test("starts today, or with the newest membership when none covers today, and ends when that membership does", () => {
    expect(suggestedDays([membership("2026-03-01")], "2026-06-15")).toEqual({ startDate: "2026-06-15", endDate: "" });

    expect(suggestedDays([membership("2026-03-01", "2027-06-30")], "2026-06-15")).toEqual({
      startDate: "2026-06-15",
      endDate: "2027-06-30",
    });

    expect(suggestedDays([membership("2026-07-01")], "2026-06-15")).toEqual({ startDate: "2026-07-01", endDate: "" });
    expect(suggestedDays([], "2026-06-15")).toEqual({ startDate: "2026-06-15", endDate: "" });
    // Somebody who has left is suggested the days of the membership that they had.

    expect(suggestedDays([membership("2026-01-01", "2026-03-31")], "2026-06-15")).toEqual({
      startDate: "2026-01-01",
      endDate: "2026-03-31",
    });
  });

  test.each([
    { memberships: [membership("2026-01-01")], startDate: "2026-06-15", endDate: "" },
    { memberships: [membership("2026-01-01", "2026-12-31")], startDate: "2026-06-15", endDate: "2026-12-31" },
    { memberships: [membership("2026-09-01", "2026-10-31")], startDate: "2026-09-01", endDate: "2026-10-31" },
    {
      // The newest membership comes first, as the server sends them.
      memberships: [membership("2025-02-01", "2025-03-31"), membership("2024-01-01", "2024-12-31")],
      startDate: "2025-02-01",
      endDate: "2025-03-31",
    },
  ])(
    "suggests the days $startDate to $endDate within a membership",
    { meta: { requirement: ["USER-UI-0009", "USER-BR-0008"], testcase: ["REPRESENTATION-TC-0005:H5xMEP9S"] } },
    ({ memberships, startDate, endDate }) => {
      expect(suggestedDays(memberships, "2026-06-15")).toEqual({ startDate, endDate });
    },
  );

  test("suggests no Organization whose records stand in the way", () => {
    const offered = [{ id: "west" }, { id: "north" }];

    expect(suggestedOrganization(offered, [west], { startDate: "2026-04-15", endDate: "" })?.id).toBe("north");
    expect(suggestedOrganization(offered, [west], { startDate: "2026-05-01", endDate: "" })?.id).toBe("west");
    expect(suggestedOrganization([offered[0]!], [west], { startDate: "2026-04-01", endDate: "" })).toBeUndefined();
  });

  test("names the membership that ends before the days do", () => {
    const ending = membership("2026-03-01", "2026-06-30");

    expect(endingMembership([ending], { startDate: "2026-04-01", endDate: "" })).toBe(ending);
    expect(endingMembership([ending], { startDate: "2026-04-01", endDate: "2026-07-01" })).toBe(ending);
    expect(endingMembership([ending], { startDate: "2026-04-01", endDate: "2026-06-30" })).toBeUndefined();
  });
});
