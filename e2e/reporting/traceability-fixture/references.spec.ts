// Listed by the discovery check only; neither E2E configuration includes it.
// A reference in a comment is not a declaration: { type: "testcase", description: "TKT-900:comment0" }
import { expect, test } from "@playwright/test";

const testcase = (description: string) => ({ type: "testcase", description });

test.describe("references", () => {
  test("declares two", { annotation: [testcase("TKT-901:kdy40CB8"), testcase("TKT-902:bbbbbbbb")] }, () => {
    expect('{ type: "testcase", description: "TKT-900:string00" }').toBeDefined();
  });

  for (const value of [1, 2]) {
    test(`is parameterized ${value}`, { annotation: testcase("TKT-903:cccccccc") }, () => {});
  }

  test.skip("is skipped", { annotation: testcase("TKT-904:dddddddd") }, () => {});

  test("fails", { annotation: testcase("TKT-905:eeeeeeee") }, () => {
    expect(1).toBe(2);
  });

  test("declares none", () => {});
});
