import { expect, type Locator } from "@playwright/test";

// Rich, deterministic CommonMark/GFM content, saved through the real Ticket form.
const wideText = "W".repeat(256);
const markdown = [
  "# Markdown typography",
  "## Heading two",
  "### Heading three",
  "#### Heading four",
  "##### Heading five",
  "###### Heading six",
  "A **bold** and *italic* paragraph with `inline code` and ~~old~~ text. [Help](/org/default/tickets)",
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
  const renderer = description.locator("[data-markdown-document]");
  const heading = renderer.locator("h1");
  const code = renderer.locator("code[data-language]").first();
  const link = renderer.getByRole("link", { name: "Help" });
  await expect(heading).toHaveText("Markdown typography");
  await expect(code).toContainText("Example code");
  // The grammar of a language loads on demand.
  await expect(renderer.locator('code[data-language="ts"] [style*="--x-syntax"]').first()).toBeVisible();
  await expect(renderer.locator("table")).toBeVisible();
  await expect(renderer.locator('input[type="checkbox"]')).toHaveCount(2);
  await expect(renderer.locator('input[type="checkbox"]').first()).toBeChecked();
  await expect(renderer.locator('input[type="checkbox"]').last()).not.toBeChecked();
  for (const checkbox of await renderer.locator('input[type="checkbox"]').all()) {
    await expect(checkbox).toBeDisabled();
  }
  await expect(renderer.locator("strong").first()).toHaveCSS("font-weight", "600");
  await expect(renderer.locator("em").first()).toHaveCSS("font-style", "italic");
  await expect(renderer.getByText("old", { exact: true })).toHaveCSS("text-decoration-line", "line-through");
  await expect(link).toHaveAttribute("href", "/org/default/tickets");
  await expect(renderer.locator("h1, h2, h3, h4, h5, h6").first()).toHaveText("Markdown typography");
  await expect(renderer.getByText("Image reference", { exact: true })).toBeVisible();
  await expect(renderer.locator("img, b")).toHaveCount(0);

  const result = await renderer.evaluate((root) => {
    const heading = root.querySelector("h1");
    const paragraph = root.querySelector("p");
    const link = root.querySelector('a[href="/org/default/tickets"]');
    const quote = root.querySelector("blockquote");
    const list = root.querySelector("ul");
    const code = root.querySelector("code[data-language]");
    const table = root.querySelector("table")?.parentElement;
    if (!heading || !paragraph || !link || !quote || !list || !code || !table) {
      throw new Error("Missing Markdown styling fixtures");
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

// Only the nodes that Visual mode can edit. The full fixture above also holds
// content that only the read-only view formats.
export function editableMarkdown() {
  return [
    "# Markdown typography",
    "## Heading two",
    "### Heading three",
    "#### Heading four",
    "##### Heading five",
    "###### Heading six",
    "A **bold** and *italic* paragraph with `inline code` and ~~old~~ text. [Help](/org/default/tickets)",
    "> Quote",
    "- Item one\n- Item two",
    "1. Ordered one\n2. Ordered two",
    "```text\nExample code\n```",
  ].join("\n\n");
}

export async function readMarkdownStyles(root: Locator) {
  return root.evaluate((element) => {
    const typography = ["font-size", "font-weight", "line-height", "color"];
    const box = ["background-color", "border-top-width", "border-left-width", "border-radius", "padding-left"];
    const targets = [
      ...["h1", "h2", "h3", "h4", "h5", "h6", "p", "em"].map((selector) => ({
        name: selector,
        selector,
        properties: typography,
      })),
      { name: "strong", selector: "strong", properties: typography },
      { name: "a", selector: "a", properties: [...typography, "text-decoration-line"] },
      { name: "p code", selector: "p code > span", properties: [...typography, ...box] },
      { name: "del", selector: ".line-through", properties: ["text-decoration-line"] },
      { name: "blockquote", selector: "blockquote", properties: [...typography, ...box] },
      { name: "ul", selector: "ul", properties: ["list-style-type", "padding-left"] },
      { name: "ol", selector: "ol", properties: ["list-style-type", "padding-left"] },
      { name: "code block", selector: "code[data-language]", properties: [...typography, ...box, "overflow-x"] },
    ];
    return targets.flatMap(({ name, selector, properties }) => {
      const node = element.querySelector(selector);
      if (!node) throw new Error("Missing Markdown style target: " + name);
      const style = getComputedStyle(node);
      return properties.map((property) => ({ element: name, property, value: style.getPropertyValue(property) }));
    });
  });
}

/** The read-only view must look like Visual mode for the same Markdown. */
export async function expectVisualModeStyles(
  description: Locator,
  editorStyles: Awaited<ReturnType<typeof readMarkdownStyles>>,
) {
  expect(await readMarkdownStyles(description.locator("[data-markdown-document]"))).toEqual(editorStyles);
}
