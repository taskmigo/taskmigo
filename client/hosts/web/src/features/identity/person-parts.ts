import { defineUIResource } from "#/internal/shared/ui-access/define.ts";

/** The fields of a person, which are hidden on their page one by one. */
export const personFields = {
  firstName: defineUIResource({
    id: "people.detail.fields.first-name",
    label: "First name of a person",
    context: "instance",
  }),
  lastName: defineUIResource({
    id: "people.detail.fields.last-name",
    label: "Last name of a person",
    context: "instance",
  }),
  displayName: defineUIResource({
    id: "people.detail.fields.display-name",
    label: "Display name of a person",
    context: "instance",
  }),
  username: defineUIResource({
    id: "people.detail.fields.username",
    label: "Username of a person",
    context: "instance",
  }),
  email: defineUIResource({ id: "people.detail.fields.email", label: "Email of a person", context: "instance" }),
  status: defineUIResource({ id: "people.detail.fields.status", label: "Status of a person", context: "instance" }),
  retainedAt: defineUIResource({
    id: "people.detail.fields.retained-at",
    label: "Retention date of a person",
    context: "instance",
  }),
} as const;
