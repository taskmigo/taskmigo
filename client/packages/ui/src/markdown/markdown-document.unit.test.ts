import { describe, expect, it } from "vitest";
import { canRoundTripMarkdown } from "./markdown-document";
import { Features } from "../../../../test/tags";

describe("Markdown round-trip", { tags: [Features.Tickets, Features.UiKit] }, () => {
  it.each(["", "Plain text", "## Issue", "**Bold**", "*Italic*", "Text with `code`"])("preserves %s", (source) => {
    expect(canRoundTripMarkdown(source)).toBe(true);
  });

  it("does not authorize rewriting a different source representation", () => {
    expect(canRoundTripMarkdown("**Bold**")).toBe(true);
    expect(canRoundTripMarkdown("**Bold**\n\n\n")).toBe(false);
  });
});

it.each([
  "a | b\n:-|--:\n| x \\| y | |\n|x|",
  "Before\n\n| **名前** | b |\n| --- | :---: |\n| [go](/work) | `a\\|b` |\n\nAfter",
  "| a |\n| --- |\n| a\\\\b |",
])("imports GFM %s", { tags: [Features.Tickets, Features.UiKit] }, (source) =>
  expect(canRoundTripMarkdown(source)).toBe(true),
);

it.each(["A | B\n---|---\na|b|extra", "| <script> |\n| --- |", "| [bad](javascript:alert) |\n| --- |"])(
  "keeps unsupported tables in source mode: %s",
  { tags: [Features.Tickets, Features.UiKit], meta: { testcase: ["TICKET-SCREENS-TC-0023:wOBjoAXq"] } },
  (source) => expect(canRoundTripMarkdown(source)).toBe(false),
);

it("round-trips a thousand body cells", { tags: [Features.Tickets, Features.UiKit] }, () => {
  const source = [
    "| A ".repeat(10) + "|",
    "| --- ".repeat(10) + "|",
    ...Array.from({ length: 100 }, () => "| 内容 ".repeat(10) + "|"),
  ].join("\n");

  expect(canRoundTripMarkdown(source)).toBe(true);
});

it.each(["\n", "\r\n"])(
  "accepts tables interleaved with task lists and %j line endings",
  { tags: [Features.Tickets, Features.UiKit] },
  (newline) => {
    const source = [
      "## Summary",
      "",
      "| Status |",
      "|---|",
      "| Open |",
      "",
      "- [x] Reported",
      "- [ ] Resolved",
      "",
      "| Owner |",
      "|---|",
      "| Team |",
      "",
    ].join(newline);

    expect(canRoundTripMarkdown(source)).toBe(true);
  },
);
