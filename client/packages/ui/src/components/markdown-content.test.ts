import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MarkdownContent } from "./markdown-content";

function renderMarkdown(value: string) {
  return renderToStaticMarkup(createElement(MarkdownContent, { value }));
}

describe("Read-only Markdown", () => {
  it("renders semantic CommonMark without an editor", () => {
    const source = "# Heading\n\n**Bold** and *italic* and `inline`\n\n> Quote\n\n- One\n- Two\n\n---\n\n```ts\nconst x = 1;\n```";
    const result = renderMarkdown(source);
    expect(result).toContain("<h1>Heading</h1>");
    expect(result).toContain("<strong>Bold</strong>");
    expect(result).toContain("<em>italic</em>");
    expect(result).toContain("<code>inline</code>");
    expect(result).toContain("<blockquote>");
    expect(result).toContain("<li>Two</li>");
    expect(result).toContain("<hr/>");
    expect(result).toContain('<pre><code class="language-ts">');
    expect(result).not.toMatch(/contenteditable|data-lexical|role="textbox"/i);
  });

  it("renders GFM tables, task lists and strikethrough", () => {
    const result = renderMarkdown("| Field | Value |\n| --- | --- |\n| Status | Open |\n\n- [x] Done\n- [ ] Pending\n\n~~Old~~");
    expect(result).toContain('class="typeset-scroll"');
    expect(result).toContain("<table>");
    expect(result).toContain("<th>Field</th>");
    expect(result).toContain("<td>Open</td>");
    expect(result).toContain("<del>Old</del>");
    expect(result.match(/<input[^>]*disabled[^>]*>/g)).toHaveLength(2);
    expect(result).toMatch(/<input[^>]*checked[^>]*>/);
  });

  it("keeps raw HTML visible without interpreting it", () => {
    const result = renderMarkdown("<script>alert(1)</script>\n\n<img src=x onerror=alert(1)>\n\n<strong>literal</strong>");
    expect(result).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(result).toContain("&lt;img");
    expect(result).toContain("&lt;strong&gt;literal&lt;/strong&gt;");
    expect(result).not.toMatch(/<script|<img|<strong>/);
  });

  it("preserves safe links and prevents unsafe URLs or automatic image requests", () => {
    const result = renderMarkdown(
      "[safe](https://example.com) [local](/work/tickets) [mail](mailto:help@example.com)\n\n" +
        "[unsafe](javascript:alert%281%29) [data](data:text/html,test) [irc](irc://example.com)\n\n" +
        "![diagram](https://example.com/image.png) ![blocked](javascript:alert%281%29)",
    );
    expect(result).toContain('href="https://example.com"');
    expect(result).toContain('href="/work/tickets"');
    expect(result).toContain('href="mailto:help@example.com"');
    expect(result).toContain('href="https://example.com/image.png"');
    expect(result).toContain("Image: diagram");
    expect(result).toContain("Image: blocked");
    expect(result).not.toMatch(/href="(?:javascript:|data:|irc:)|<img|<link[^>]*preload/i);
  });
});
