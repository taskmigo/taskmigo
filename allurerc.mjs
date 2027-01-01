// Allure Report 3 only presents execution evidence that the CI jobs collected. It gates nothing.
import { checkResults } from "./scripts/test-report/results.mjs";

const { CI_SELECTION, GITHUB_EVENT_NAME, GITHUB_SHA, GITHUB_RUN_ID, GITHUB_RUN_ATTEMPT } = process.env;

/** The test checks that the push selected. Throws for a selection that does not name them. */
function selectedTestChecks() {
  let selection;
  try {
    selection = JSON.parse(CI_SELECTION);
  } catch (error) {
    throw new Error("CI_SELECTION is not JSON", { cause: error });
  }
  if (!Array.isArray(selection?.selected)) throw new Error("CI_SELECTION names no selected check");
  return selection.selected.filter((check) => check in checkResults);
}

/** A published report has to name its revision and run, and which test checks it holds, because a push runs a subset. */
function reportName() {
  if (GITHUB_EVENT_NAME !== "push" || !CI_SELECTION) return "Taskmigo test execution";
  const checks = selectedTestChecks();
  return `Taskmigo next ${GITHUB_SHA} · run ${GITHUB_RUN_ID} attempt ${GITHUB_RUN_ATTEMPT} · test checks: ${
    checks.join(", ") || "none"
  }`;
}

export default {
  name: reportName(),
  output: "allure-report",
  historyPath: process.env["ALLURE_HISTORY_PATH"] || "allure-history.jsonl",
  appendHistory: true,
  // One run of every check adds about 12 MB, and the whole file is cached again on each push to next.
  historyLimit: 20,
  plugins: {
    awesome: { options: { singleFile: false, groupBy: ["runner", "parentSuite", "suite"] } },
  },
};
