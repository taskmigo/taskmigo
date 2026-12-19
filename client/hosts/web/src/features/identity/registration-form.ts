type Assignment = { id: string };

export type RegistrationValues = {
  firstName: string;
  lastName: string;
  username: string;
  email: string;
  groups: readonly Assignment[];
  roles: readonly Assignment[];
};

/** Required fields are present once trimmed. The server stays authoritative for everything else. */
export function registrationComplete({ firstName, lastName, username }: RegistrationValues) {
  return [firstName, lastName, username].every((value) => value.trim().length > 0);
}

/** Build the registration request. Emails and assignments are sent only when provided. */
export function registrationBody(values: RegistrationValues) {
  const email = values.email.trim();

  return {
    username: values.username.trim(),
    firstName: values.firstName.trim(),
    lastName: values.lastName.trim(),
    ...(email && { emails: [email] }),
    ...(values.groups.length > 0 && { groupIds: values.groups.map((group) => group.id) }),
    ...(values.roles.length > 0 && { roleIds: values.roles.map((role) => role.id) }),
  };
}
