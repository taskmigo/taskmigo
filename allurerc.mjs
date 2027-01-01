// Allure Report 3 only presents execution evidence that the CI jobs collected. It gates nothing.
export default {
  name: "Taskmigo test execution",
  output: "allure-report",
  historyPath: process.env["ALLURE_HISTORY_PATH"] || "allure-history.jsonl",
  appendHistory: true,
  // One run of every check adds about 12 MB, and the whole file is cached again on each push to next.
  historyLimit: 20,
  plugins: {
    awesome: { options: { singleFile: false, groupBy: ["runner", "parentSuite", "suite"] } },
  },
};
