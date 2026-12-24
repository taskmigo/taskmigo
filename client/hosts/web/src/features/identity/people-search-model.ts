export const statuses = ["ACTIVE", "SUSPENDED", "DISABLED", "RETAINED"] as const;

/** The stored column names stay stable so saved preferences keep working. */
export const optionalColumns = ["Username", "Email", "Status", "Retained at"] as const;
export type PeopleColumn = (typeof optionalColumns)[number];
export const defaultColumns: readonly PeopleColumn[] = ["Username", "Status"];

/** Column ids behind each stored optional column name. */
export const columnIds: Record<PeopleColumn, string> = {
  Username: "username",
  Email: "emails",
  Status: "status",
  "Retained at": "retainedAt",
};

export function visibilityOf(columns: readonly PeopleColumn[]) {
  const shown = new Set<string>(columns);

  return Object.fromEntries(optionalColumns.map((name) => [columnIds[name], shown.has(name)]));
}

export function namesOf(visible: readonly string[]) {
  return optionalColumns.filter((name) => visible.includes(columnIds[name]));
}
