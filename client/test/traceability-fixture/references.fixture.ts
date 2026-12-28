// Listed by the discovery check only; no Vitest project includes it.
// A reference in a comment is not a declaration: meta: { testcase: ["EXAMPLE-TC-0900:comment0"] }
import { describe, expect, it, test } from "vitest";

describe("references", () => {
  test("declares two", { meta: { testcase: ["EXAMPLE-TC-0901:kdy40CB8", "EXAMPLE-TC-0902:bbbbbbbb"] } }, () => {
    expect('meta: { testcase: ["EXAMPLE-TC-0900:string00"] }').toBeDefined();
  });

  it.each([1, 2])("is parameterized %s", { meta: { testcase: ["EXAMPLE-TC-0903:cccccccc"] } }, () => {});

  test.skip("is skipped", { meta: { testcase: ["EXAMPLE-TC-0904:dddddddd"] } }, () => {});

  test("fails", { retry: 2, meta: { testcase: ["EXAMPLE-TC-0905:eeeeeeee"] } }, () => {
    expect(1).toBe(2);
  });

  test("declares none", () => {});
});
