import { expect, test } from "vitest";

import authorizationConfig from "../hosts/authorization/vite.config";
import packageJson from "../package.json";

test("keeps browser minimums fixed and aligns authorization build targets", () => {
  expect(packageJson.browserslist).toEqual([
    "chrome >= 140",
    "edge >= 140",
    "firefox >= 140",
    "safari >= 18.0",
    "ios >= 18.0",
  ]);

  expect(authorizationConfig.build?.target).toEqual(["chrome140", "edge140", "firefox140", "safari18.0", "ios18.0"]);
});
