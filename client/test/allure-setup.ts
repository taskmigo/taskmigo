// Adds the metadata that a test already declares to its Allure result, so that no test declares it twice.
import { label, parameter } from "allure-js-commons";
import { beforeEach } from "vitest";

beforeEach(async ({ task }) => {
  for (const value of task.meta.testcase ?? []) {
    await label("testcase", value);
  }
  for (const value of task.meta.requirement ?? []) {
    await label("requirement", value);
  }
  for (const tag of task.tags ?? []) {
    if (tag.startsWith("feature/")) {
      await label("feature", tag.slice("feature/".length));
    }
  }
  if (task.file.projectName) {
    await parameter("project", task.file.projectName);
  }
});
