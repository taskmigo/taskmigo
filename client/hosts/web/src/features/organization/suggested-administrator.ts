/** The signed-in User. `id` is missing for a sign-in that does not report it. */
export interface Viewer {
  id: string | undefined;
  username: string;
  name: string;
}

/** The System User cannot be given access, so it is never suggested. */
export function suggestedAdministrator({ id, username, name }: Viewer) {
  return id === undefined || username === "system" ? undefined : { id, code: "", displayName: name };
}
