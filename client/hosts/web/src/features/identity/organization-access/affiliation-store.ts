import type { AccessScope, AffiliationRecord, EngagementType } from "@taskmigo/protocol";
import type { SdkClient } from "@taskmigo/sdk";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import type { AffiliationKind } from "./AffiliationDialog.tsx";

export interface AffiliationValues {
  type: EngagementType;
  startDate: string;
  endDate: string;
}

/** Where the memberships or the engagements of one person are kept, in an Organization or in a Project. */
export interface AffiliationStore {
  /** Which of the two places it is, so that a refusal can name it. */
  place: "organization" | "project";
  /** Everything that a change makes outdated. */
  queryKey: readonly string[];
  add(values: AffiliationValues): Promise<unknown>;
  change(record: AffiliationRecord, values: AffiliationValues): Promise<unknown>;
  remove(record: AffiliationRecord): Promise<unknown>;
}

const days = ({ startDate, endDate }: AffiliationValues) => ({ startDate, ...(endDate && { endDate }) });

export function organizationAffiliations(
  sdk: SdkClient,
  organizationId: string,
  kind: AffiliationKind,
  personId: string,
): AffiliationStore {
  const person = { userId: personId, accessScope: { organizationId } };
  const people = sdk.organizationPeople;
  const membership = kind === "membership";

  return {
    place: "organization",
    queryKey: ["organization-people"],
    add: async (values) =>
      unwrapSdkResult(
        membership
          ? await people.addMembership({ ...person, ...days(values) })
          : await people.addEngagement({ ...person, ...days(values), type: values.type }),
      ),
    change: async (record, values) => {
      const change = { ...person, ...days(values), recordId: record.id, version: record.version };

      return unwrapSdkResult(
        membership ? await people.updateMembership(change) : await people.updateEngagement(change),
      );
    },
    remove: async (record) => {
      const target = { ...person, recordId: record.id };

      return unwrapSdkResult(
        membership ? await people.removeMembership(target) : await people.removeEngagement(target),
      );
    },
  };
}

/** A Project has memberships only. */
export function projectAffiliations(sdk: SdkClient, accessScope: AccessScope, personId: string): AffiliationStore {
  const person = { userId: personId, accessScope };
  const members = sdk.projectMembers;

  return {
    place: "project",
    queryKey: ["project-members"],
    add: async (values) => unwrapSdkResult(await members.addMembership({ ...person, ...days(values) })),
    change: async (record, values) =>
      unwrapSdkResult(
        await members.updateMembership({ ...person, ...days(values), recordId: record.id, version: record.version }),
      ),
    remove: async (record) => unwrapSdkResult(await members.removeMembership({ ...person, recordId: record.id })),
  };
}
