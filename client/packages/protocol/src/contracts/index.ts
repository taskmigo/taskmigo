import { accountSettingsContract } from "#/contracts/account-settings.ts";
import { runtimeContract } from "#/contracts/runtime.ts";
import { languageContract } from "#/contracts/language.ts";
import { ticketFieldsContract } from "#/contracts/ticket-fields.ts";
import { groupsContract, usersContract } from "#/contracts/identity.ts";
import { rolesContract, statementPlaygroundContract, statementsContract } from "#/contracts/authorization.ts";
import { auditContract, configurationContract } from "#/contracts/system.ts";

import { ticketsContract, ticketTypesContract } from "#/contracts/ticketing.ts";

import { appsContract } from "#/contracts/apps.ts";

export const contracts = Object.freeze({
  runtime: runtimeContract,
  accountSettings: accountSettingsContract,
  language: languageContract,
  ticketFields: ticketFieldsContract,
  tickets: ticketsContract,
  ticketTypes: ticketTypesContract,
  users: usersContract,
  groups: groupsContract,
  roles: rolesContract,
  statements: statementsContract,
  statementPlayground: statementPlaygroundContract,
  audit: auditContract,
  configuration: configurationContract,
  apps: appsContract,
});
