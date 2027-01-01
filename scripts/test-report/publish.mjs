/**
 * Decides whether the report of a push to next may replace the published one, and describes what is published. Imports
 * nothing, because the publishing job holds a deployment credential and installs no dependency.
 */

/**
 * Throws for evidence of another run, which must never be published under the identity of this one. The attempt is the
 * one that built the report: a later attempt of the run can leave the report of an earlier one.
 */
export function provenance(evidence, run) {
  if (evidence.sha !== run.sha || String(evidence.runId) !== String(run.id)) {
    throw new Error(`The report is of revision ${evidence.sha} of run ${evidence.runId}, not of run ${run.id}`);
  }
  const runAttempt = Number(evidence.runAttempt);
  if (!Number.isInteger(runAttempt) || runAttempt < 1) throw new Error("The report names no attempt of its run");
  return {
    schema: 1,
    sha: run.sha,
    runId: run.id,
    runNumber: run.number,
    runAttempt,
    totals: evidence.totals,
    incomplete: evidence.gaps.map(({ source, variant, reason }) => ({ source, variant, reason })),
    reused: evidence.reused ?? [],
  };
}

/**
 * @param published the provenance that the site serves now, or `null` when it serves none
 * @returns why the report must not be published, or `null`
 */
export function reasonToKeep(next, published) {
  // A push that selected no test check has nothing to show. A job that ran and left nothing is a gap, which shows.
  if (!next.totals.tests && !next.incomplete.length) return "This run has no test result and no missing one";
  if (!published) return null;
  const newer =
    published.runNumber > next.runNumber ||
    (published.runNumber === next.runNumber && published.runAttempt > next.runAttempt);
  return newer ? `Run ${published.runNumber} attempt ${published.runAttempt} is published, which is newer` : null;
}

/**
 * `head_branch` of a run is `next` for a tag of that name too, and any workflow can be named `CI`. So only a run of the
 * CI workflow on a commit that the branch holds may publish.
 *
 * @param path the workflow file of the run
 * @param comparison the status of comparing the commit of the run with the tip of `refs/heads/next`
 */
export function isFromNext(path, comparison) {
  return path?.split("@")[0] === ".github/workflows/ci.yaml" && ["ahead", "identical"].includes(comparison);
}

/** Only a missing file means that nothing is published. Any other answer leaves the site as it is. */
export async function readPublished(url, fetcher = fetch) {
  const response = await fetcher(url, { cache: "no-store" });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Cannot read what is published: ${response.status} ${url}`);
  const published = await response.json();
  if (!Number.isInteger(published.runNumber) || !Number.isInteger(published.runAttempt)) {
    throw new Error("The published provenance names no run: " + url);
  }
  return published;
}
