import { defineUIResource } from "#/internal/shared/ui-access/define.ts";

/** The parts that show what a person has in an Organization, on their page and in the list. */
export const organizationPersonParts = {
  access: defineUIResource({
    id: "organization-people.detail.access",
    label: "Access of a person in an organization",
    context: "organization",
  }),
  memberships: defineUIResource({
    id: "organization-people.detail.memberships",
    label: "Memberships of a person in an organization",
    context: "organization",
  }),
  engagements: defineUIResource({
    id: "organization-people.detail.engagements",
    label: "Engagements of a person in an organization",
    context: "organization",
  }),
};
