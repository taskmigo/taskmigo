import { expect, it } from "vitest";
import { displayText } from "./display-text.ts";

it.each([
  ["a missing value", undefined, undefined],
  ["an empty text", "", undefined],
  ["zero", 0, "0"],
  ["No", false, "false"],
  ["a list", ["a", "b"], "a, b"],
  ["a text in the language of the user", { en: "Priority", vi: "Ưu tiên" }, "Ưu tiên"],
  ["a text without that language", { en: "Priority" }, "Priority"],
])("shows %s", (_, value, text) => {
  expect(displayText(value, "vi")).toBe(text);
});
