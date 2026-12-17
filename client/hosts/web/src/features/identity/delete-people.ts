type Removal = { ok: boolean; status?: number };

export type DeletionReport = {
  deleted: string[];
  failed: { id: string; status?: number }[];
};

/**
 * Delete Users with one request each. Deletion is not atomic: a failure, a denial or a
 * thrown error never stops the remaining requests, and the report keeps the input order.
 */
export async function deletePeople(ids: readonly string[], remove: (id: string) => Promise<Removal>) {
  const outcomes = await Promise.all(
    ids.map(async (id): Promise<Removal & { id: string }> => {
      try {
        return { id, ...(await remove(id)) };
      } catch {
        return { id, ok: false };
      }
    }),
  );

  const report: DeletionReport = { deleted: [], failed: [] };
  for (const { id, ok, status } of outcomes) {
    if (ok) {
      report.deleted.push(id);
    } else {
      report.failed.push(status === undefined ? { id } : { id, status });
    }
  }

  return report;
}
