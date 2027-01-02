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
  createTicket: defineUIResource({ id: "tickets.actions.create", label: "Create a ticket", context: "work" }),
} as const;

/** Changes that are made where their control is, without a page of their own. */
export const changeActions = {
  deletePeople: defineUIResource({ id: "people.actions.delete", label: "Delete people", context: "instance" }),
  setPassword: defineUIResource({
    id: "people.actions.set-password",
    label: "Set the password of a person",
    context: "instance",
  }),
  setManagingOrganization: defineUIResource({
    id: "people.actions.set-managing-organization",
    label: "Set the managing Organization of an account",
    context: "instance",
  }),
  changeAccess: defineUIResource({
    id: "organization-people.actions.edit",
    label: "Change the access of a person",
    context: "organization",
  }),
  changeMemberships: defineUIResource({
    id: "organization-people.actions.manage-memberships",
    label: "Add, change and end memberships",
    context: "organization",
  }),
  changeEngagements: defineUIResource({
    id: "organization-people.actions.manage-engagements",
    label: "Add, change and end engagements",
    context: "organization",
  }),
  createStatement: defineUIResource({
    id: "statement-playground.actions.create",
    label: "Create a Statement in the playground",
    context: "instance",
  }),
  createOrganization: defineUIResource({
    id: "organizations.actions.create",
    label: "Add an organization",
    context: "instance",
  }),
  renameOrganization: defineUIResource({
    id: "organizations.actions.rename",
    label: "Rename an organization",
    context: "instance",
  }),
  moveOrganization: defineUIResource({
    id: "organizations.actions.move",
    label: "Move an organization",
    context: "instance",
  }),
  archiveOrganization: defineUIResource({
    id: "organizations.actions.archive",
    label: "Archive an organization",
    context: "instance",
  }),
  restoreOrganization: defineUIResource({
    id: "organizations.actions.restore",
    label: "Restore an organization",
    context: "instance",
  }),
  organizationHistory: defineUIResource({
    id: "organizations.detail.history",
    label: "History of an organization",
    context: "instance",
  }),
  createProject: defineUIResource({
    id: "projects.actions.create",
    label: "Add a project",
    context: "organization",
  }),
  renameProject: defineUIResource({
    id: "projects.actions.rename",
    label: "Rename a project",
    context: "organization",
  }),
  archiveProject: defineUIResource({
    id: "projects.actions.archive",
    label: "Archive a project",
    context: "organization",
  }),
  restoreProject: defineUIResource({
    id: "projects.actions.restore",
    label: "Restore a project",
    context: "organization",
  }),
  projectHistory: defineUIResource({
    id: "projects.detail.history",
    label: "History of a project",
    context: "organization",
  }),
  projectOrganizations: defineUIResource({
    id: "projects.detail.organizations",
    label: "Organizations of a project",
    context: "organization",
  }),
  inviteToProject: defineUIResource({
    id: "projects.actions.invite",
    label: "Invite organizations to a project",
    context: "organization",
  }),
  changeProjectParticipation: defineUIResource({
    id: "projects.actions.participation",
    label: "Change or end participation in a project",
    context: "organization",
  }),
  answerProjectInvitations: defineUIResource({
    id: "projects.actions.invitations",
    label: "Answer invitations to projects",
    context: "organization",
  }),
  changeProjectMembers: defineUIResource({
    id: "project-members.actions.manage-memberships",
    label: "Add, change and end project memberships",
    context: "project",
  }),
  changeProjectRepresentations: defineUIResource({
    id: "project-members.actions.manage-representations",
    label: "Add, change and end representations",
    context: "project",
  }),
  changeCommentRetention: defineUIResource({
    id: "configuration.actions.change-comment-retention",
    label: "Change the comment retention time",
    context: "instance",
  }),
  changeEmail: defineUIResource({
    id: "email.actions.change",
    label: "Save the mail server",
    context: "instance",
  }),
  removeEmail: defineUIResource({
    id: "email.actions.remove",
    label: "Remove the mail server",
    context: "instance",
  }),
  testEmail: defineUIResource({ id: "email.actions.test", label: "Send a test email", context: "instance" }),
  createTicketType: defineUIResource({
    id: "ticket-types.actions.create",
    label: "Add a ticket type",
    context: "work",
  }),
  editTicketType: defineUIResource({
    id: "ticket-types.actions.edit",
    label: "Edit a ticket type",
    context: "work",
  }),
  createTemplateVersion: defineUIResource({
    id: "ticket-types.actions.create-template-version",
    label: "Add a template version",
    context: "work",
  }),
  createTicketField: defineUIResource({
    id: "ticket-fields.actions.create",
    label: "Add a ticket field",
    context: "work",
  }),
  editTicketField: defineUIResource({
    id: "ticket-fields.actions.edit",
    label: "Edit a ticket field",
    context: "work",
  }),
  archiveTicketField: defineUIResource({
    id: "ticket-fields.actions.archive",
    label: "Archive a ticket field",
    context: "work",
  }),
} as const;

/** The parts of the list and of the page of one kind of Group or Role. */
export const accessResourceParts = {
  instance: {
    groups: {
      create: pageActions.addGroup,
      edit: pageActions.editGroup,
      delete: defineUIResource({ id: "groups.actions.delete", label: "Delete groups", context: "instance" }),
      details: defineUIResource({ id: "groups.detail.details", label: "Details of a group", context: "instance" }),
      access: defineUIResource({ id: "groups.detail.access", label: "Access of a group", context: "instance" }),
    },
    roles: {
      create: pageActions.addRole,
      edit: pageActions.editRole,
      delete: defineUIResource({ id: "roles.actions.delete", label: "Delete roles", context: "instance" }),
      details: defineUIResource({ id: "roles.detail.details", label: "Details of a role", context: "instance" }),
      access: defineUIResource({ id: "roles.detail.access", label: "Access of a role", context: "instance" }),
    },
  },
  organization: {
    groups: {
      create: pageActions.addOrganizationGroup,
      edit: pageActions.editOrganizationGroup,
      delete: defineUIResource({
        id: "organization-groups.actions.delete",
        label: "Delete organization groups",
        context: "organization",
      }),
      details: defineUIResource({
        id: "organization-groups.detail.details",
        label: "Details of an organization group",
        context: "organization",
      }),
      access: defineUIResource({
        id: "organization-groups.detail.access",
        label: "Access of an organization group",
        context: "organization",
      }),
    },
    roles: {
      create: pageActions.addOrganizationRole,
      edit: pageActions.editOrganizationRole,
      delete: defineUIResource({
        id: "organization-roles.actions.delete",
        label: "Delete organization roles",
        context: "organization",
      }),
      details: defineUIResource({
        id: "organization-roles.detail.details",
        label: "Details of an organization role",
        context: "organization",
      }),
      access: defineUIResource({
        id: "organization-roles.detail.access",
        label: "Access of an organization role",
        context: "organization",
      }),
    },
  },
} as const;
