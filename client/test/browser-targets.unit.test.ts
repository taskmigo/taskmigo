// @module-tag feature/tooling

import { expect, test } from "vitest";

import authorizationConfig from "../hosts/authorization/vite.config";

// Also fails when the installed caniuse-lite does not know a listed version. Next.js would then silently use its
// default browsers.
test("keeps browser minimums fixed and aligns authorization build targets", () => {
  expect(authorizationConfig.build?.target).toEqual(["chrome125", "edge125", "firefox137", "ios17.5", "safari17.5"]);
});
