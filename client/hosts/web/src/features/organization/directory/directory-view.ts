import type { DirectorySource } from "@taskmigo/protocol";

/** What both views of the directory read. */
export interface DirectoryView {
  organizationId: string;
  includeDescendants: boolean;
  /** The Organizations of which the viewer sees something. */
  sources: readonly DirectorySource[];
}

/** The value of a choice that narrows nothing. */
export const all = "all";

/** The chosen source, or none once the directory no longer reads it. */
export function chosenSource(choice: string, { organizationId, includeDescendants, sources }: DirectoryView) {
  const read = includeDescendants || choice === organizationId;

  return read && sources.some(({ id }) => id === choice) ? choice : all;
}

export function sourceLabel({ name, archived }: DirectorySource, archivedMark: string) {
  return archived ? `${name} · ${archivedMark}` : name;
}
