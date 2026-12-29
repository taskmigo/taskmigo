import { defineUIResource } from "#/internal/shared/ui-access/define.ts";

/** Adding and changing records, which have pages of their own and buttons that lead to them. */
export const pageActions = {
  addPerson: defineUIResource({ id: "people.actions.create", label: "Add a person", context: "instance" }),
  editPerson: defineUIResource({ id: "people.actions.edit", label: "Edit a person", context: "instance" }),
  addGroup: defineUIResource({ id: "groups.actions.create", label: "Add a group", context: "instance" }),
  editGroup: defineUIResource({ id: "groups.actions.edit", label: "Edit a group", context: "instance" }),
  addRole: defineUIResource({ id: "roles.actions.create", label: "Add a role", context: "instance" }),
  editRole: defineUIResource({ id: "roles.actions.edit", label: "Edit a role", context: "instance" }),
  addOrganizationGroup: defineUIResource({
    id: "organization-groups.actions.create",
    label: "Add an organization group",
    context: "organization",
  }),
  editOrganizationGroup: defineUIResource({
    id: "organization-groups.actions.edit",
    label: "Edit an organization group",
    context: "organization",
  }),
  addOrganizationRole: defineUIResource({
    id: "organization-roles.actions.create",
    label: "Add an organization role",
    context: "organization",
  }),
  editOrganizationRole: defineUIResource({
    id: "organization-roles.actions.edit",
    label: "Edit an organization role",
    context: "organization",
  }),
  addOrganizationRule: defineUIResource({
    id: "organization-rules.actions.create",
    label: "Add an organization access rule",
    context: "organization",
  }),
  createTicket: defineUIResource({ id: "tickets.actions.create", label: "Create a ticket", context: "organization" }),
} as const;
