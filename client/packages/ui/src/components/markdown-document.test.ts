import { describe, expect, it } from "vitest";
import { canRoundTripMarkdown } from "./markdown-document";

describe("Markdown round-trip", () => {
  it.each(["", "Plain text", "## Issue", "**Bold**", "*Italic*", "Text with `code`"])("preserves %s", (source) => {
    expect(canRoundTripMarkdown(source)).toBe(true);
  });

  it("does not authorize rewriting a different source representation", () => {
    expect(canRoundTripMarkdown("**Bold**")).toBe(true);
    expect(canRoundTripMarkdown("**Bold**\n\n\n")).toBe(false);
  });
});
