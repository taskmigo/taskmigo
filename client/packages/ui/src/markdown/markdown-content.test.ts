import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { markdownComponents, MarkdownContent } from "./MarkdownContent";

function render(source: string) {
  return renderToStaticMarkup(createElement(MarkdownContent, { value: source }));
}

describe("standalone Markdown rendering", () => {
  it("only overrides components for security, privacy and accessible names", () => {
    expect(new Set(Object.keys(markdownComponents))).toEqual(new Set(["a", "img", "input"]));
  });

  it("uses native Streamdown styling without a Typeset container", () => {
    const markup = render("# Heading\n\nFirst\n\nSecond\n\n- Item");
    expect(markup).toContain('data-streamdown="heading-1"');
    expect(markup).toContain('data-streamdown="unordered-list"');
    expect(markup).not.toContain('class="typeset');
    expect(markup).not.toContain("sd:");
  });

  it("renders semantic CommonMark without mounting an editor", () => {
    const markup = render(
      "# Heading\n\nA **bold** and *italic* sentence.\n\n> Quote\n\n- First\n- Second\n\n```ts\nconst value = 1;\n```",
    );

    expect(markup).toMatch(/<h1\b[^>]*>Heading<\/h1>/);
    expect(markup).toMatch(/data-streamdown="strong"[^>]*>bold</);
    expect(markup).toContain("<em>italic</em>");
    expect(markup).toContain('data-streamdown="blockquote"');
    expect(markup).toContain('data-streamdown="unordered-list"');
    expect(markup).toMatch(/<li\b[^>]*>First<\/li>/);
    expect(markup).toContain('data-streamdown="code-block"');
    expect(markup).toContain("const value = 1;");
    expect(markup).not.toMatch(/contenteditable|data-lexical-editor/i);
  });

  it("renders GFM tables, strikethrough and read-only task indicators", () => {
    const markup = render(
      "~~old~~\n\n| Name | Status |\n| --- | --- |\n| Ticket | Open |\n\n- [x] Done\n- [ ] Pending",
    );

    expect(markup).toContain("<del>old</del>");
    expect(markup).toContain('data-streamdown="table-wrapper"');
    expect(markup).toMatch(/<th\b[^>]*>Name<\/th>/);
    expect(markup).toMatch(/<td\b[^>]*>Open<\/td>/);
    expect(markup.match(/type="checkbox"/g)).toHaveLength(2);
    expect(markup.match(/disabled=""/g)).toHaveLength(2);
    expect(markup).toContain('checked=""');
  });

  it("names each task checkbox by its state", { meta: { issue: ["taskmigo/taskmigo#628"] } }, () => {
    const markup = render("- [x] Done\n- [ ] Pending");

    expect(markup).toMatch(/<input(?=[^>]*checked="")[^>]*aria-label="Completed"/);
    expect(markup).toMatch(/<input(?![^>]*checked="")[^>]*aria-label="Not completed"/);
  });

  it("renders raw HTML as inert visible text", () => {
    const markup = render("<script>alert(1)</script>\n\n<img src=x onerror=alert(1)>");
    expect(markup).toContain("&lt;script&gt;");
    expect(markup).toContain("&lt;img");
    expect(markup).not.toMatch(/<script|<img/i);
  });

  it.each(["javascript:alert%281%29", "data:text/html;base64,WA==", "vbscript:msgbox", "//example.com/path"])(
    "does not render a clickable unsafe URL: %s",
    (url) => {
      const markup = render("[unsafe](" + url + ")");
      expect(markup).toContain("unsafe");
      expect(markup).not.toContain("href=");
    },
  );

  it("retains safe links and avoids automatic image requests", () => {
    const markup = render(
      "[Help](https://example.com/help) [Local](/work/tickets)\n\n![Screenshot](https://example.com/private.png)",
    );

    expect(markup).toContain('href="https://example.com/help"');
    expect(markup).toContain('href="/work/tickets"');
    expect(markup).toContain('href="https://example.com/private.png"');
    expect(markup).toContain("Screenshot");
    expect(markup).not.toMatch(/<img|rel="preload"/i);
  });

  it("does not repair unfinished Markdown in static mode", () => {
    const markup = render("Unfinished **bold");
    expect(markup).toContain("Unfinished **bold");
    expect(markup).not.toMatch(/<strong\b|data-streamdown="strong"/);
  });

  it("preserves unrecognized Markdown syntax as text", () => {
    expect(render(":::custom\nUnsupported\n:::")).toContain(":::custom");
  });
});
