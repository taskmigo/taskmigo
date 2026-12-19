type Selectable = {
  id?: string | null | undefined;
  username?: string | null | undefined;
  status?: string | null | undefined;
};

/**
 * Retained Users and the signed-in User's own row can never be selected for deletion.
 * The session subject is the sign-in username, so the row matches on either identity.
 */
export function selectableIds(users: readonly Selectable[], signedIn: string) {
  return users.flatMap(({ id, username, status }) =>
    id && id !== signedIn && username !== signedIn && status !== "RETAINED" ? [id] : [],
  );
}
