type Assignment = { id: string };

export type PersonEdits = {
  firstName: string;
  lastName: string;
  email: string;
  groups: readonly Assignment[];
  roles: readonly Assignment[];
};

export type PersonOriginal = PersonEdits & {
  /** Every email the person has; the form edits only the first one. */
  emails: readonly string[];
};

const sameIds = (left: readonly Assignment[], right: readonly Assignment[]) =>
  left.length === right.length && left.every((item) => right.some((other) => other.id === item.id));

/**
 * Build the update request from what actually changed. Omitted fields stay as they are on the server; a present
 * Group or Role list replaces the direct assignments. The form edits the first email, so any others are kept.
 */
export function updateBody(original: PersonOriginal, edits: PersonEdits) {
  const firstName = edits.firstName.trim();
  const lastName = edits.lastName.trim();
  const email = edits.email.trim();
  const emailChanged = email !== original.email.trim();

  return {
    ...(firstName !== original.firstName && { firstName }),
    ...(lastName !== original.lastName && { lastName }),
    ...(emailChanged && { emails: [...(email ? [email] : []), ...original.emails.slice(1)] }),
    ...(!sameIds(edits.groups, original.groups) && { groupIds: edits.groups.map((group) => group.id) }),
    ...(!sameIds(edits.roles, original.roles) && { roleIds: edits.roles.map((role) => role.id) }),
  };
}
