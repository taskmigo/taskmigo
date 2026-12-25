export type DeletionReport = {
  deleted: string[];
  failed: { id: string; error: unknown }[];
};

/**
 * Delete records with one request each. Deletion is not atomic: a failure never stops the
 * remaining requests, and the report keeps the input order.
 */
export async function deleteEach(ids: readonly string[], remove: (id: string) => Promise<void>) {
  const outcomes = await Promise.allSettled(ids.map((id) => remove(id)));

  const report: DeletionReport = { deleted: [], failed: [] };
  for (const [index, id] of ids.entries()) {
    const outcome = outcomes[index];
    if (outcome?.status === "rejected") {
      report.failed.push({ id, error: outcome.reason });
    } else {
      report.deleted.push(id);
    }
  }

  return report;
}
