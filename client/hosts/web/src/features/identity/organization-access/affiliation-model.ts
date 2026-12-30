import type { AffiliationRecord, AffiliationState, EngagementType } from "@taskmigo/protocol";

export const engagementTypes = ["EMPLOYEE", "CONTRACTOR", "PARTNER", "GUEST"] as const satisfies EngagementType[];

/** Records are dated by the day in UTC, the same day by which the server tells their state. */
export const todayInUtc = (now: Date = new Date()) => now.toISOString().slice(0, 10);

/** A calendar date as an instant that formats as that date when the time zone is UTC. */
export const dayInUtc = (date: string) => new Date(`${date}T00:00:00Z`);

/** What a person's memberships amount to: current before upcoming before ended. */
export function membershipState(records: readonly AffiliationRecord[]): AffiliationState | undefined {
  return (["CURRENT", "UPCOMING", "ENDED"] as const).find((state) => records.some((record) => record.state === state));
}

/** What to say on the memberships of somebody with access: they have left, or their current membership is ending. */
export function accessNotice(records: readonly AffiliationRecord[]) {
  if (membershipState(records) === "ENDED") {
    return "stillHasAccess";
  }

  return records.some((record) => record.state === "CURRENT" && record.endDate) ? "keepsAccess" : undefined;
}

/** A current record can be ended while it has no end, or one that is still to come. */
export const canEnd = (record: AffiliationRecord, today: string) =>
  record.state === "CURRENT" && (!record.endDate || record.endDate > today);

/**
 * What keeps these days from being saved. A record that has started stays started and an ended one stays ended, so those
 * changes are explained before they are sent.
 */
export function periodProblem(
  startDate: string,
  endDate: string,
  record?: Pick<AffiliationRecord, "startDate" | "endDate">,
  today: string = todayInUtc(),
) {
  if (!startDate) {
    return "startRequired";
  }

  if (endDate && endDate < startDate) {
    return "endBeforeStart";
  }

  // By the dates rather than the state that was read, as a record can start or end while the page is open.
  if (record && record.startDate <= today && startDate > today) {
    return "startedStaysStarted";
  }

  const ended = record?.endDate !== undefined && record.endDate !== null && record.endDate < today;

  return ended && (!endDate || endDate >= today) ? "endedStaysEnded" : undefined;
}
