// Listed by the discovery check only; no Vitest project includes it.
// A reference in a comment is not a declaration: meta: { testcase: ["TKT-900:comment0"] }
import { describe, expect, it, test } from "vitest";

describe("references", () => {
  test("declares two", { meta: { testcase: ["TKT-901:kdy40CB8", "TKT-902:bbbbbbbb"] } }, () => {
    expect('meta: { testcase: ["TKT-900:string00"] }').toBeDefined();
  });

  it.each([1, 2])("is parameterized %s", { meta: { testcase: ["TKT-903:cccccccc"] } }, () => {});

  test.skip("is skipped", { meta: { testcase: ["TKT-904:dddddddd"] } }, () => {});

  test("fails", { retry: 2, meta: { testcase: ["TKT-905:eeeeeeee"] } }, () => {
    expect(1).toBe(2);
  });

  test("declares none", () => {});
});
