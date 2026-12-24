import { describe, expect, it } from "vitest";
import { resolveText } from "./text.ts";

const messages = { roles: { title: "Vai trò" } };

describe("resolveText", () => {
  it("translates $t(key) and shows other text as written", () => {
    expect(resolveText("$t(roles.title)", messages, "vi")).toBe("Vai trò");
    expect(resolveText("Roles (5$)", messages, "vi")).toBe("Roles (5$)");
    expect(resolveText("$$t(roles.title)", messages, "vi")).toBe("$t(roles.title)");
  });

  it.each(["$t(roles.missing)", "$t(roles)", "$t(roles.title", "$data.roles"])("refuses %s", (text) => {
    expect(() => resolveText(text, messages, "vi")).toThrow();
  });
});
