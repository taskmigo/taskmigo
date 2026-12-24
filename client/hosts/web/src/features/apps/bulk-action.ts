type Outcome = { ok: boolean; status?: number };

export type BulkReport = {
  done: string[];
  failed: { id: string; status?: number }[];
};

/**
 * Runs one request for each id. The whole is not atomic: a failure, a denial or a thrown error never stops the
 * remaining requests, and the report keeps the input order.
 */
export async function runForEach(ids: readonly string[], run: (id: string) => Promise<Outcome>) {
  const outcomes = await Promise.all(
    ids.map(async (id): Promise<Outcome & { id: string }> => {
      try {
        return { id, ...(await run(id)) };
      } catch {
        return { id, ok: false };
      }
    }),
  );

  const report: BulkReport = { done: [], failed: [] };
  for (const { id, ok, status } of outcomes) {
    if (ok) {
      report.done.push(id);
    } else {
      report.failed.push(status === undefined ? { id } : { id, status });
    }
  }

  return report;
}
