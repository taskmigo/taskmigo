import type { AffiliationRecord, ProjectRepresentation } from "@taskmigo/protocol";
import { contains, overlaps, periodProblem, todayInUtc } from "../organization-access/affiliation-model.ts";

/**
 * A new representation starts today, or with the newest membership when no membership covers today, and ends when that
 * membership does.
 */
export function suggestedDays(memberships: readonly AffiliationRecord[], today: string = todayInUtc()) {
  const covering = memberships.find((membership) => contains(membership, { startDate: today, endDate: today }));
  const startDate = covering ? today : (memberships[0]?.startDate ?? today);

  return { startDate, endDate: (covering ?? memberships[0])?.endDate ?? "" };
}

/** The first of the offered Organizations that a new representation with these days can name right away. */
export function suggestedOrganization<T extends { id: string }>(
  offered: readonly T[],
  representations: readonly ProjectRepresentation[],
  days: { startDate: string; endDate: string },
) {
  return offered.find(
    ({ id }) =>
      !representations.some(
        (record) => record.organizationId === id && (record.state !== "ENDED" || overlaps(record, days)),
      ),
  );
}

/** The membership that holds the start date but ends before these days do. */
export function endingMembership(
  memberships: readonly AffiliationRecord[],
  { startDate, endDate }: { startDate: string; endDate: string },
) {
  return memberships.find(
    (membership) =>
      membership.endDate &&
      contains(membership, { startDate, endDate: startDate }) &&
      (!endDate || endDate > membership.endDate),
  );
}

/** What keeps these days from being saved, before the server is asked. */
export function representationProblem(
  values: { organizationId: string; startDate: string; endDate: string },
  memberships: readonly AffiliationRecord[],
  representations: readonly ProjectRepresentation[],
  record?: ProjectRepresentation,
  today: string = todayInUtc(),
) {
  const period = periodProblem(values.startDate, values.endDate, record, today);

  if (period) {
    return period;
  }

  const days = { startDate: values.startDate, ...(values.endDate && { endDate: values.endDate }) };

  // Days that are only taken away stay inside the membership that they are in.
  const takesOnly = record !== undefined && contains(record, days);

  if (!takesOnly) {
    // A representation stays in its own membership, while a new one takes whichever covers its days.
    const usable = record ? memberships.filter(({ id }) => id === record.membershipId) : memberships;

    if (!usable.some((membership) => contains(membership, days))) {
      return record && memberships.some((membership) => contains(membership, days))
        ? "otherMembership"
        : "outsideMembership";
    }
  }

  const shared = representations.some(
    (other) => other.id !== record?.id && other.organizationId === values.organizationId && overlaps(other, days),
  );

  return shared ? "overlaps" : undefined;
}
