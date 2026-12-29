/** The suggestions of an expression editor without those that name a field the screen may not show. */
export function offeredCompletions<Candidate extends { label: string }>(
  candidates: readonly Candidate[],
  fields: readonly { path: string; reference: string }[],
  hidden: (path: string) => boolean,
): Candidate[] {
  const names = new Set(fields.filter(({ path }) => hidden(path)).map(({ reference }) => reference));

  return candidates.filter(({ label }) => !names.has(label));
}
