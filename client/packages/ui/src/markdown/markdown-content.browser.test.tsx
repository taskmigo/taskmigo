import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { MarkdownContent } from "./MarkdownContent";
import { MarkdownEditor } from "./MarkdownEditor";
import { Browsers, Features } from "../../../../test/tags";

afterEach(cleanup);

function read(source: string) {
  const { container } = render(<MarkdownContent value={source} />);

  return container.querySelector<HTMLElement>("[data-markdown-document]")!;
}

// The reader exposes a task as a list item with a checkbox, and Visual mode as one checkbox.
function visibleMarkup(root: Element) {
  const copy = root.cloneNode(true) as Element;
  for (const state of copy.querySelectorAll("input")) {
    state.remove();
  }
  for (const item of copy.querySelectorAll("li[role=checkbox]")) {
    for (const name of ["role", "aria-checked", "tabindex"]) {
      item.removeAttribute(name);
    }
  }

  return copy.innerHTML;
}

describe(
  "a document that Visual mode can edit",
  { tags: [Features.Tickets, Features.UiKit, Browsers.Fine], meta: { requirement: ["TICKET-UI-0003"] } },
  () => {
    it.each([
      ["headings", "# One\n\n## Two\n\n### Three\n\n#### Four\n\n##### Five\n\n###### Six"],
      ["paragraphs with single newlines", "First line\nSecond line\n\nNext paragraph"],
      ["inline formats", "A **bold**, *italic*, ***both***, ~~old~~ and `code` text"],
      ["links", '[Help](/work/tickets) and [**docs**](https://example.com/docs "Title")'],
      ["quotes", "> First line\n> Second *line*"],
      ["bullets", "- One\n- Two\n    - Nested\n        - Deeper\n- Three"],
      ["numbers", "3. Three\n4. Four\n    - Nested\n5. Five"],
      ["tasks", "## Recovery\n\n- [x] Reported\n- [ ] Investigating\n\n## Notes\n\n- Ordinary"],
      ["code", "```ts\nconst a = 1;\n\n\tindented();\n```\n\n```\nplain\n```"],
      ["tables", "| **Name** | Count | State |\n| :--- | ---: | :---: |\n| [Go](/work) | `a\\|b` |  |"],
      ["mixed blocks", "Before\n\n| Status |\n| --- |\n| Open |\n\n- [x] Done\n\n> Note\n\nAfter"],
    ])("renders %s with the same markup as Visual mode", async (_, source) => {
      const reader = read(source);
      const { container } = render(<MarkdownEditor value={source} onChange={() => {}} label="Description" />);
      const editor = container.querySelector("[data-lexical-editor]");
      expect(editor).not.toBeNull();
      // Visual mode adds the scroll container of a table, and both modes load grammars, after the first render.
      await expect.poll(() => visibleMarkup(editor!) === visibleMarkup(reader)).toBe(true);
      expect(visibleMarkup(editor!)).toBe(visibleMarkup(reader));
    });
  },
);

describe.each([
  ["Visual mode", (source: string) => <MarkdownEditor value={source} onChange={() => {}} label="Description" />],
  ["the read-only view", (source: string) => <MarkdownContent value={source} />],
])(
  "code in %s",
  { tags: [Features.Tickets, Features.UiKit, Browsers.Fine], meta: { requirement: ["TICKET-UI-0003"] } },
  (_, show) => {
    it.each([
      ["ts", 'const name = "a";', "const", "TypeScript"],
      ["json", '{ "done": true }', "true", "JSON"],
      ["bash", "if true; then exit; fi", "if", "Shell"],
      ["yaml", "enabled: true", "true", "YAML"],
      ["java", "class Ticket {}", "class", "Java"],
      ["sql", "SELECT id", "SELECT", "SQL"],
    ])(
      "names and colors %s",
      { meta: { testcase: ["TICKET-SCREENS-TC-0029:P_ahDXEU"] } },
      async (language, code, keyword, name) => {
        render(show("```" + language + "\n" + code + "\n```"));
        const token = page.getByRole("code").getByText(keyword);
        await expect.element(token).toBeVisible();
        await expect.element(page.getByText(name)).toBeVisible();

        await expect
          .poll(() => getComputedStyle(token.element()).color)
          .not.toBe(getComputedStyle(token.element().parentElement!).color);
      },
    );

    it.each(["", "text", "unknown"])("shows the language %j of a plain fence", (language) => {
      const { container } = render(show("```" + language + "\nconst a = 1;\n```"));
      const code = container.querySelector("code")!;
      expect(code).toHaveTextContent("const a = 1;");
      expect(code.querySelector("[style]")).toBeNull();
      expect(code.getAttribute("style") ?? "").toBe("");
      expect(code.previousElementSibling).toMatchTextContent(new RegExp("^" + language + "$"));
    });

    it("copies the code without the language", async () => {
      const write = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
      render(<div className="pt-16">{show("```ts\nconst a = 1;\n\n\tindented();\n```\n\n```\nplain\n```")}</div>);
      await page.getByRole("button", { name: "Copy code" }).first().click();
      expect(write).toHaveBeenLastCalledWith("const a = 1;\n\n\tindented();");
      await page.getByRole("button", { name: "Copy code" }).last().click();
      expect(write).toHaveBeenLastCalledWith("plain");
      write.mockRestore();
    });
  },
);

it(
  "colors a whole line when compiling the grammar takes longer than Shiki allows",
  { tags: [Features.Tickets, Features.UiKit, Browsers.Fine] },
  async () => {
    // Loading the theme would color the code again and hide an incomplete first run.
    const { rerender } = render(<MarkdownContent value={'```json\n"theme"\n```'} />);
    await expect.poll(() => page.getByText('"theme"').element().getAttribute("style")).toContain("--x-syntax");

    // On this clock, each of the first readings is one second after the last one.
    const now = Date.now.bind(Date);
    let delay = 0;
    const clock = vi.spyOn(Date, "now").mockImplementation(() => now() + (delay = Math.min(delay + 1000, 16_000)));

    // No other test uses this language, so its grammar is not compiled yet.
    rerender(<MarkdownContent value={'```kotlin\nval name = "a"\n```'} />);
    await expect.element(page.getByText('"a"')).toBeVisible();
    clock.mockRestore();
  },
);

it(
  "keeps the source of a highlighted code block that is edited",
  { tags: [Features.Tickets, Features.UiKit, Browsers.Fine] },
  async () => {
    const onChange = vi.fn<(value: string) => void>();

    // The editor header is sticky and must not cover the first line.
    render(
      <div className="pt-16">
        <MarkdownEditor value={"```ts\nconst a = 1;\n```"} onChange={onChange} label="Description" />
      </div>,
    );

    await page.getByText("const").click();
    await userEvent.keyboard("{End} // one");
    await expect.poll(() => onChange.mock.lastCall?.[0]).toBe("```ts\nconst a = 1; // one\n```");

    await expect.element(page.getByText("// one")).toHaveAttribute("style", "color: var(--x-syntax-comment);");
  },
);

it(
  "copies code with the keyboard without editing it",
  { tags: [Features.Tickets, Features.UiKit, Browsers.Fine] },
  async () => {
    const write = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
    const onChange = vi.fn<(value: string) => void>();

    render(
      <div className="pt-16">
        <MarkdownEditor value={"```ts\nconst a = 1;\n```"} onChange={onChange} label="Description" />
      </div>,
    );

    await page.getByText("const").click();
    onChange.mockClear();
    const copy = page.getByRole("button", { name: "Copy code" });
    (copy.element() as HTMLElement).focus();
    await userEvent.keyboard("{Enter}");
    await expect.poll(() => write.mock.calls).toEqual([["const a = 1;"]]);
    await userEvent.keyboard("{Delete}x");
    await expect.element(page.getByRole("code")).toHaveTextContent("const a = 1;");
    expect(onChange).not.toHaveBeenCalled();
    write.mockRestore();
  },
);

describe(
  "the read-only view",
  { tags: [Features.Tickets, Features.UiKit, Browsers.Fine], meta: { requirement: ["TICKET-UI-0003"] } },
  () => {
    it("has no editing surface and follows a changed value", async () => {
      const { container, rerender } = render(<MarkdownContent value="First" />);
      await page.getByText("First").click();
      await userEvent.keyboard("typed");
      expect(container).toMatchTextContent(/^First$/);
      expect(container.querySelector("[contenteditable=true], [role=textbox]")).toBeNull();
      rerender(<MarkdownContent value="Second" />);
      expect(container).toMatchTextContent(/^Second$/);
    });

    it(
      "[#628] shows the state of each task and keeps its links",
      { meta: { testcase: ["TICKET-SCREENS-TC-0028:cHUYnDlI"] } },
      async () => {
        read("- [x] Done\n- [ ] See [docs](/work)");
        const pending = page.getByRole("checkbox", { name: "Not completed" });
        await expect.element(page.getByRole("checkbox", { name: "Completed" })).toBeChecked();
        await expect.element(pending).toBeDisabled();

        await page
          .getByRole("listitem")
          .last()
          .click({ position: { x: 8, y: 8 } });

        await expect.element(pending).not.toBeChecked();
        await expect.element(page.getByRole("link", { name: "docs" })).toBeVisible();
      },
    );

    it("separates tasks from the ordinary items of one list", () => {
      const root = read("- [x] Task\n- Item");
      expect(root.querySelectorAll("ul")).toHaveLength(2);
      expect(root.querySelectorAll("input[type=checkbox]")).toHaveLength(1);
    });

    it("formats the blocks that Visual mode keeps in source mode", () => {
      const root = read(
        [
          "Setext\n===",
          "> Quote\n>\n> Second\n>\n> > Nested",
          "---",
          "    indented code",
          "- Item\n\n  Second paragraph\n\n  ```\n  code\n  ```",
          "Hard  \nbreak &amp; [reference][ref] https://example.com/bare",
          "[ref]: https://example.com/ref",
        ].join("\n\n"),
      );

      expect(root.querySelector("h1")).toHaveTextContent("Setext");
      expect(root.querySelectorAll("blockquote > p")).toHaveLength(2);
      expect(root.querySelector("blockquote blockquote")).toHaveTextContent("Nested");
      expect(root.querySelector("hr")).not.toBeNull();
      expect(root.querySelector("code")).toHaveTextContent("indented code");
      expect(root.querySelector("li code")).toHaveTextContent("code");
      expect(root.querySelector("li br")).not.toBeNull();
      expect(root.querySelector("p br")).not.toBeNull();
      expect(root).toMatchTextContent("break & reference");

      expect([...root.querySelectorAll("a")].map((link) => link.getAttribute("href"))).toEqual([
        "https://example.com/ref",
        "https://example.com/bare",
      ]);
    });

    it("numbers footnotes in the order of their references", () => {
      const root = read("One[^b] two[^a] again[^b].\n\n[^a]: Note A\n[^b]: Note B");
      expect([...root.querySelectorAll("sup")].map((mark) => mark.textContent)).toEqual(["1", "2", "1"]);
      expect([...root.querySelectorAll("ol > li")].map((note) => note.textContent)).toEqual(["Note B", "Note A"]);
    });

    it("renders raw HTML as inert visible text", { meta: { testcase: ["TICKET-SCREENS-TC-0027:sa8smgXW"] } }, () => {
      const root = read("<script>alert(1)</script>\n\nInline <img src=x onerror=alert(1)>");
      expect(root).toMatchTextContent("<script>alert(1)</script>");
      expect(root).toMatchTextContent("<img src=x onerror=alert(1)>");
      expect(root.querySelector("script, img")).toBeNull();
    });

    it.each(["javascript:alert%281%29", "data:text/html;base64,WA==", "vbscript:msgbox", "//example.com/path"])(
      "does not render a clickable unsafe URL: %s",
      (url) => {
        const root = read("[unsafe](" + url + ")");
        expect(root).toHaveTextContent("unsafe");
        expect(root.querySelector("a")).toBeNull();
      },
    );

    it(
      "links to images instead of requesting them",
      { meta: { testcase: ["TICKET-SCREENS-TC-0027:sa8smgXW"] } },
      () => {
        const root = read("![Screenshot](https://example.com/a.png)\n\n[![Badge](https://example.com/b.png)](/work)");
        expect(root.querySelector("img")).toBeNull();

        expect([...root.querySelectorAll("a")].map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
          ["Screenshot", "https://example.com/a.png"],
          ["Badge", "/work"],
        ]);
      },
    );

    it("keeps unfinished and unknown syntax as text", () => {
      const root = read("Unfinished **bold\n\n:::custom");
      expect(root).toMatchTextContent("Unfinished **bold");
      expect(root).toMatchTextContent(":::custom");
      expect(root.querySelector("strong")).toBeNull();
    });
  },
);
