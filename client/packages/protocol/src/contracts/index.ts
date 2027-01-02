import { accountSettingsContract } from "#/contracts/account-settings.ts";
import { runtimeContract } from "#/contracts/runtime.ts";
import { languageContract } from "#/contracts/language.ts";
import { ticketFieldsContract } from "#/contracts/ticket-fields.ts";
import { grantsContract, groupsContract, usersContract } from "#/contracts/identity.ts";
import { organizationPeopleContract } from "#/contracts/organization-people.ts";
import { organizationDirectoryContract } from "#/contracts/organization-directory.ts";
import {
  aclLogsContract,
  rolesContract,
  statementPlaygroundContract,
  statementsContract,
} from "#/contracts/authorization.ts";
import { auditContract, configurationContract } from "#/contracts/system.ts";
import { emailContract } from "#/contracts/email.ts";

import { organizationsContract } from "#/contracts/organizations.ts";
import { projectMembersContract, projectsContract } from "#/contracts/projects.ts";
import { ticketDiscussionsContract } from "#/contracts/ticket-discussions.ts";
import { ticketsContract, ticketTypesContract } from "#/contracts/ticketing.ts";

import { uiAccessContract } from "#/contracts/ui-access.ts";

export const contracts = Object.freeze({
  runtime: runtimeContract,
  accountSettings: accountSettingsContract,
  language: languageContract,
  organizations: organizationsContract,
  projects: projectsContract,
  projectMembers: projectMembersContract,
  ticketFields: ticketFieldsContract,
  tickets: ticketsContract,
  ticketTypes: ticketTypesContract,
  ticketDiscussions: ticketDiscussionsContract,
  users: usersContract,
  groups: groupsContract,
  grants: grantsContract,
  organizationPeople: organizationPeopleContract,
  organizationDirectory: organizationDirectoryContract,
  roles: rolesContract,
  statements: statementsContract,
  statementPlayground: statementPlaygroundContract,
  aclLogs: aclLogsContract,
  audit: auditContract,
  configuration: configurationContract,
  email: emailContract,
  uiAccess: uiAccessContract,
});
