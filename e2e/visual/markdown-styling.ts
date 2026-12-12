import { expect, type Locator, type TestInfo } from "@playwright/test";
import { writeFile } from "node:fs/promises";

// Rich, deterministic CommonMark/GFM content, saved through the real Ticket form.
const wideText = "W".repeat(256);
const markdown = [
  "# Markdown typography",
  "## Heading two",
  "### Heading three",
  "#### Heading four",
  "##### Heading five",
  "###### Heading six",
  "A **bold** and *italic* paragraph with `inline code` and ~~old~~ text. [Help](/work/tickets)",
  "A second paragraph with **_combined emphasis_**, a [remote link](https://example.com/docs), punctuation and tiếng Việt. Longer text demonstrates wrapping and readable line height in compact layouts.",
  "First line with a hard break.  \nSecond line.",
  "> Quote\n>\n> A second quoted paragraph with **emphasis**.\n> > Nested quote.",
  "- Item one\n  - Nested item\n    - Third level\n- Item two",
  "3. Ordered one\n4. Ordered two\n   - Nested unordered item",
  "- [x] Done\n- [ ] Pending",
  "```text\nExample code\n" + wideText + "\n```",
  '```ts\nconst ticket = { title: "Fix login", done: false };\nconsole.log(ticket.title);\n```',
  "    Indented code block\n    second line",
  "| Name | Status | Count |\n| :--- | :---: | ---: |\n| Ticket | " + wideText + " | 12 |\n| Review | Open | 2 |",
  "---",
  "![Image reference](https://example.com/private.png)",
  "Raw HTML is text: <b>not markup</b>.",
  "A footnote reference.[^note]\n\n[^note]: Additional context.",
  "Description review complete.",
].join("\n\n");

export function stylingMarkdown() {
  return markdown;
}

export async function expectMarkdownStyling(description: Locator) {
  const documentRoot = description.locator("[data-markdown-document]");
  const renderer = documentRoot.locator("[data-markdown-renderer]");
  await expect(documentRoot).not.toHaveClass(/\btypeset\b/);
  const heading = renderer.locator('[data-streamdown="heading-1"]');
  const code = renderer.locator('[data-streamdown="code-block"]').first();
  const table = renderer.locator('[data-streamdown="table-wrapper"]');
  const link = renderer.getByRole("link", { name: "Help" });
  await expect(heading).toHaveText("Markdown typography");
  await expect(code).toContainText("Example code");
  await expect(table.locator("table")).toBeVisible();
  await expect(renderer.locator('input[type="checkbox"]')).toHaveCount(2);
  await expect(renderer.locator('input[type="checkbox"]').first()).toBeChecked();
  await expect(renderer.locator('input[type="checkbox"]').last()).not.toBeChecked();
  for (const checkbox of await renderer.locator('input[type="checkbox"]').all()) {
    await expect(checkbox).toBeDisabled();
  }
  await expect(renderer.locator("em").first()).toHaveCSS("font-style", "italic");
  await expect(renderer.locator("del")).toHaveCSS("text-decoration-line", "line-through");
  await expect(link).toHaveAttribute("href", "/work/tickets");
  await expect(renderer.locator("h1, h2, h3, h4, h5, h6").first()).toHaveText("Markdown typography");
  await expect(renderer.getByText("Image reference", { exact: true })).toBeVisible();
  await expect(renderer.locator("img, b")).toHaveCount(0);

  const result = await documentRoot.evaluate((root) => {
    const heading = root.querySelector("h1");
    const paragraph = root.querySelector("p");
    const link = root.querySelector('a[href="/work/tickets"]');
    const quote = root.querySelector("blockquote");
    const list = root.querySelector("ul");
    const code = root.querySelector('[data-streamdown="code-block"]');
    const table = root.querySelector('[data-streamdown="table-wrapper"]');
    if (!heading || !paragraph || !link || !quote || !list || !code || !table) {
      throw new Error("Missing native Markdown styling fixtures");
    }
    const rootWidth = root.getBoundingClientRect().width;
    const contains = (node: Element) => node.getBoundingClientRect().width <= rootWidth + 1;
    const style = getComputedStyle(link);
    const probe = document.createElement("span");
    probe.style.color = "var(--primary)";
    root.append(probe);
    try {
      return {
        headingLarger:
          Number.parseFloat(getComputedStyle(heading).fontSize) >
          Number.parseFloat(getComputedStyle(paragraph).fontSize),
        headingEmphasized: Number.parseInt(getComputedStyle(heading).fontWeight, 10) > 400,
        linkUsesTheme: style.color === getComputedStyle(probe).color,
        listStyled: getComputedStyle(list).listStyleType === "disc",
        quoteStyled: Number.parseFloat(getComputedStyle(quote).borderInlineStartWidth) > 0,
        codeContained: contains(code),
        tableContained: contains(table),
        documentContained: root.scrollWidth <= root.clientWidth + 1,
      };
    } finally {
      probe.remove();
    }
  });
  expect(result).toEqual({
    headingLarger: true,
    headingEmphasized: true,
    linkUsesTheme: true,
    listStyled: true,
    quoteStyled: true,
    codeContained: true,
    tableContained: true,
    documentContained: true,
  });
}

/** Compare the same semantic elements against the existing Typeset stylesheet.
 * The reference is test-only HTML, not a historical screenshot or a second app.
 */
export async function recordMarkdownStyles(description: Locator, testInfo: TestInfo, theme: "light" | "dark") {
  const rows = await description.locator("[data-markdown-document]").evaluate((root) => {
    const reference = document.createElement("div");
    reference.className = "typeset min-w-0 break-words [--typeset-size:1rem]";
    reference.style.position = "absolute";
    reference.style.visibility = "hidden";
    reference.style.width = root.getBoundingClientRect().width + "px";
    // Constant synthetic markup only; never insert stored Markdown or user HTML.
    reference.innerHTML = [
      "<h1>Markdown typography</h1><h2>Heading two</h2><h3>Heading three</h3>",
      "<h4>Heading four</h4><h5>Heading five</h5><h6>Heading six</h6>",
      '<p>A <strong>bold</strong> and <em>italic</em> paragraph with <code>inline code</code> and <del>old</del> text. <a href="/work/tickets">Help</a></p>',
      "<blockquote><p>Quote</p></blockquote>",
      '<ul><li>Item one</li></ul><ol start="3"><li>Ordered one</li></ol>',
      "<pre><code>Example code</code></pre>",
      '<div class="typeset-scroll"><table><thead><tr><th>Name</th></tr></thead><tbody><tr><td>Ticket</td></tr></tbody></table></div>',
      "<hr>",
    ].join("");
    if (!root.parentElement) throw new Error("Missing Markdown parent");
    root.parentElement.append(reference);
    try {
      const typography = ["font-size", "font-weight", "line-height", "color"];
      const box = ["background-color", "border-top-width", "border-left-width", "border-radius", "padding-left"];
      const targets = [
        ...["h1", "h2", "h3", "h4", "h5", "h6", "p", "strong", "em"].map((selector) => ({
          selector,
          properties: typography,
        })),
        { selector: "a", properties: [...typography, "text-decoration-line"] },
        { selector: "p code", properties: [...typography, ...box] },
        { selector: "del", properties: ["text-decoration-line"] },
        { selector: "blockquote", properties: [...typography, ...box] },
        { selector: "ul", properties: ["list-style-type", "padding-left"] },
        { selector: "ol", properties: ["list-style-type", "padding-left"] },
        { selector: "pre", properties: [...typography, ...box, "overflow-x"] },
        { selector: "th", properties: [...typography, ...box] },
        { selector: "td", properties: [...typography, ...box] },
        { selector: "hr", properties: ["border-top-width", "border-top-color"] },
      ];
      const differences = [];
      for (const { selector, properties } of targets) {
        const before = reference.querySelector(selector);
        const after = root.querySelector(selector);
        if (!before || !after) continue;
        const oldStyle = getComputedStyle(before);
        const newStyle = getComputedStyle(after);
        for (const property of properties) {
          const typeset = oldStyle.getPropertyValue(property);
          const streamdown = newStyle.getPropertyValue(property);
          if (typeset !== streamdown) differences.push({ element: selector, property, typeset, streamdown });
        }
      }
      const heading = reference.querySelector("h1");
      const paragraph = reference.querySelector("p");
      if (
        !heading ||
        !paragraph ||
        Number.parseFloat(getComputedStyle(heading).fontSize) <= Number.parseFloat(getComputedStyle(paragraph).fontSize)
      ) {
        throw new Error("Typeset reference stylesheet is not active");
      }
      return differences;
    } finally {
      reference.remove();
    }
  });
  const variant = testInfo.project.name.replace(/-light$/, "-" + theme);
  await writeFile(testInfo.outputPath("markdown-styles-" + variant + ".json"), JSON.stringify(rows), "utf8");
}
