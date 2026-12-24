import type { Assignments } from "./access-resource.ts";

export type AccessResourceValues = {
  displayName: string;
  code: string;
  description: string;
} & Assignments;

export const emptyValues: AccessResourceValues = {
  displayName: "",
  code: "",
  description: "",
  groups: [],
  roles: [],
  statements: [],
};

/** Required fields are present once trimmed. The server stays authoritative for everything else. */
export function valuesComplete({ displayName, code }: AccessResourceValues) {
  return displayName.trim().length > 0 && code.trim().length > 0;
}

type Assignment = { id: string };

const ids = (items: readonly Assignment[]) => items.map((item) => item.id);

const sameIds = (left: readonly Assignment[], right: readonly Assignment[]) =>
  left.length === right.length && left.every((item) => right.some((other) => other.id === item.id));

/** Builds the creation request. The description and assignments are sent only when provided. */
export function creationBody(values: AccessResourceValues) {
  const description = values.description.trim();

  return {
    profile: {
      code: values.code.trim(),
      displayName: values.displayName.trim(),
      ...(description && { description }),
    },
    groupIds: values.groups.length > 0 ? { groupIds: ids(values.groups) } : {},
    roleIds: values.roles.length > 0 ? { roleIds: ids(values.roles) } : {},
    statementIds: values.statements.length > 0 ? { statementIds: ids(values.statements) } : {},
  };
}

/**
 * Builds the update request from what actually changed. Omitted fields stay as they are on the server, an empty
 * description clears it, and a present list replaces the direct assignments.
 */
export function updateBody(original: AccessResourceValues, values: AccessResourceValues) {
  const displayName = values.displayName.trim();
  const description = values.description.trim();

  return {
    profile: {
      ...(displayName !== original.displayName && { displayName }),
      ...(description !== original.description && { description }),
    },
    groupIds: sameIds(values.groups, original.groups) ? {} : { groupIds: ids(values.groups) },
    roleIds: sameIds(values.roles, original.roles) ? {} : { roleIds: ids(values.roles) },
    statementIds: sameIds(values.statements, original.statements) ? {} : { statementIds: ids(values.statements) },
  };
}
