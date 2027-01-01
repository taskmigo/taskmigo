import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { button, DocumentEditor } from "./test/DocumentEditor";
import { Browsers, Features } from "../../../../test/tags";

afterEach(async () => {
  cleanup();
  await page.viewport(1024, 768);
});

test(
  "creates, navigates and edits a table through localized controls",
  {
    tags: [Features.Tickets, Features.UiKit, Browsers.Fine],
    meta: { testcase: ["TICKET-SCREENS-TC-0022:a2Nj6g4V"] },
  },
  async () => {
    render(<DocumentEditor />);
    await page.getByRole("textbox").click();
    await userEvent.keyboard("/table");
    await page.getByRole("option", { name: "Table" }).click();
    await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
    await page.getByRole("option", { name: "2 columns" }).click();
    await page.getByRole("option", { name: "2 rows" }).click();
    await expect.element(page.getByRole("table")).toBeVisible();
    await userEvent.keyboard("A{Tab}B{Tab}C");
    await expect.element(page.getByRole("cell").first()).toHaveTextContent("C");
    await button("Table actions").click();
    await button("Align center").click();
    await button("Markdown").click();
    await expect.element(page.getByRole("textbox")).toHaveValue("| A | B |\n| :---: | --- |\n| C |  |\n|  |  |");
    await button("Visual").click();
    await expect.element(page.getByRole("columnheader").first()).toHaveTextContent("A");
  },
);

/** Taps an action of the table, and waits until the list of actions has closed. */
async function tapTableAction(name: string) {
  await button("Table actions").click();
  await button(name).click();
  await expect.element(button(name)).not.toBeInTheDocument();
  await expect.element(page.getByRole("textbox", { name: "Description" })).toHaveFocus();
}

test(
  "taps insert a table, and insert, align and delete its rows and columns",
  {
    tags: [Features.Tickets, Features.UiKit, Browsers.Touch],
    meta: { requirement: ["TICKET-UI-0002"], testcase: ["TICKET-FORMS-TC-0007:qr0srLZn"] },
  },
  async () => {
    render(<DocumentEditor />);
    await page.getByRole("textbox").click();
    await userEvent.keyboard("/table");
    await page.getByRole("option", { name: "Table" }).click();
    await page.getByRole("option", { name: "2 columns" }).click();
    await page.getByRole("option", { name: "2 rows" }).click();
    await expect.element(page.getByRole("table")).toBeVisible();
    await userEvent.keyboard("A");

    await tapTableAction("Align center");
    await tapTableAction("Insert column right");
    await userEvent.keyboard("N");
    await expect.poll(() => page.getByRole("columnheader").elements()).toHaveLength(3);
    await tapTableAction("Insert row below");
    await userEvent.keyboard("R");
    await expect.poll(() => page.getByRole("row").elements()).toHaveLength(4);

    await tapTableAction("Delete row");
    await expect.poll(() => page.getByRole("row").elements()).toHaveLength(3);
    await tapTableAction("Delete column");
    await expect.poll(() => page.getByRole("columnheader").elements()).toHaveLength(2);

    await button("Markdown").click();
    await expect.element(page.getByRole("textbox")).toHaveValue("| A |  |\n| :---: | --- |\n|  |  |\n|  |  |");
  },
);

test(
  "a wide table of a phone scrolls inside the editor up to its last column, and the page does not",
  {
    tags: [Features.Tickets, Features.UiKit, Browsers.Touch],
    meta: { requirement: ["TICKET-UI-0002"], testcase: ["TICKET-FORMS-TC-0008:yjy1Vv-Z"] },
  },
  async () => {
    await page.viewport(360, 720);
    const names = Array.from({ length: 18 }, (_, index) => `Column ${index + 1}`);
    const source = [`| ${names.join(" | ")} |`, "| --- ".repeat(18) + "|"].join("\n");
    const { container } = render(<DocumentEditor source={source} />);
    const last = page.getByRole("columnheader", { name: "Column 18" });
    await expect.element(last).toBeInTheDocument();

    const frame = container.querySelector("[data-markdown-editor]")!;
    const column = last.element();
    column.scrollIntoView({ block: "nearest", inline: "nearest" });

    let scroller = column.parentElement!;
    while (scroller !== frame && scroller.scrollLeft === 0) {
      scroller = scroller.parentElement!;
    }

    expect(scroller).not.toBe(frame);
    // A finger can scroll only what shows a scroll bar, not what merely hides its overflow.
    expect(getComputedStyle(scroller).overflowX).toMatch(/^(auto|scroll)$/);
    const shown = scroller.getBoundingClientRect();
    expect(column.getBoundingClientRect().right).toBeLessThanOrEqual(shown.right + 1);
    expect(column.getBoundingClientRect().left).toBeGreaterThanOrEqual(shown.left - 1);
    expect(shown.right).toBeLessThanOrEqual(360);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(360);
    expect(globalThis.scrollX).toBe(0);
  },
);

test(
  "keeps original bytes across an unchanged mode switch",
  {
    tags: [Features.Tickets, Features.UiKit, Browsers.Fine],
    meta: { testcase: ["TICKET-SCREENS-TC-0021:ycXIY32_"] },
  },
  async () => {
    const source = "A | B\n:-|--:\n| x |";
    render(<DocumentEditor source={source} />);
    await page.getByRole("cell").first().click();
    await button("Markdown").click();
    await expect.element(page.getByRole("textbox")).toHaveValue(source);
  },
);

const pastedSource = "| Key |\n| --- |\n| value |";

function pasteTable(editor: Element) {
  const event = new ClipboardEvent("paste", { clipboardData: new DataTransfer(), bubbles: true, cancelable: true });
  // #654: Firefox creates its own DataTransfer for synthetic paste events.
  event.clipboardData?.setData("text/plain", pastedSource);
  expect(event.clipboardData?.getData("text/plain")).toBe(pastedSource);
  editor.dispatchEvent(event);
}

test(
  "keeps pasted Markdown literal inside a code block",
  { tags: [Features.Tickets, Features.UiKit, Browsers.Fine] },
  async () => {
    render(<DocumentEditor source={"```text\nexample\n```"} />);
    await page.getByText("example").click();
    await userEvent.keyboard("{End}");
    // The browser reports the new caret position to the editor in a later task.
    await expect.poll(() => getSelection()?.focusOffset).toBe("example".length);
    pasteTable(page.getByRole("textbox").element());
    await button("Markdown").click();
    await expect.element(page.getByRole("textbox")).toHaveValue("```text\nexample" + pastedSource + "\n```");
  },
);

test(
  "pastes Markdown, protects the header and final column, and restores deleted tables",
  {
    tags: [Features.Tickets, Features.UiKit, Browsers.Fine],
    meta: { testcase: ["TICKET-SCREENS-TC-0022:a2Nj6g4V"] },
  },
  async () => {
    render(<DocumentEditor />);
    const editor = page.getByRole("textbox");
    await editor.click();
    pasteTable(editor.element());
    const table = page.getByRole("table");
    await expect.element(table).toBeVisible();
    await page.getByText("Key").click();
    await button("Table actions").click();
    await expect.element(button("Delete row")).not.toBeInTheDocument();
    await expect.element(button("Delete column")).not.toBeInTheDocument();
    await button("Insert column right").click();
    await userEvent.keyboard("Name");
    await button("Table actions").click();
    await button("Insert row below").click();
    await userEvent.keyboard("Jane");
    await expect.element(table).toMatchTextContent("Jane");
    await button("Table actions").click();
    await button("Delete table").click();
    await expect.element(table).not.toBeInTheDocument();
    await userEvent.keyboard("{Control>}z{/Control}");
    await expect.element(table).toMatchTextContent("Jane");
  },
);

async function expectContainedTable(width: number) {
  await page.viewport(width, 720);
  const source = ["| A ".repeat(18) + "|", "| --- ".repeat(18) + "|"].join("\n");
  render(<DocumentEditor source={source} />);
  const table = page.getByRole("table").element();
  expect(table.clientWidth).toBeGreaterThan(width);
  expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(width);
  document.documentElement.classList.add("dark");
  try {
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(width);
  } finally {
    document.documentElement.classList.remove("dark");
  }
}

const wideTables = "contains wide tables at %i pixels";

test.each([768, 1280])(wideTables, { tags: [Features.Tickets, Features.UiKit, Browsers.Fine] }, expectContainedTable);

test.each([360])(wideTables, { tags: [Features.Tickets, Features.UiKit, Browsers.Touch] }, expectContainedTable);

test(
  "leaves a header-only table with Tab and keeps typed text outside",
  { tags: [Features.Tickets, Features.UiKit, Browsers.Fine] },
  async () => {
    render(<DocumentEditor source={"| Only |\n| --- |"} />);
    await page.getByText("Only").click();
    await userEvent.keyboard("{Tab}Outside");
    await expect.element(page.getByRole("table")).not.toMatchTextContent("Outside");
    await button("Markdown").click();
    await expect.element(page.getByRole("textbox")).toHaveValue("| Only |\n| --- |\n\nOutside");
  },
);

test(
  "preserves task status when editing a table surrounded by incident notes",
  { tags: [Features.Tickets, Features.UiKit, Browsers.Fine] },
  async () => {
    const source = ["## Summary", "", "| Status |", "|---|", "| Open |", "", "- [x] Reported", "- [ ] Resolved"].join(
      "\r\n",
    );

    render(<DocumentEditor source={source} />);
    await expect.element(page.getByRole("checkbox", { name: "Reported", exact: false })).toBeChecked();
    await expect.element(page.getByRole("checkbox", { name: "Resolved" })).not.toBeChecked();
    await page.getByText("Open").click();
    await userEvent.keyboard("{End} now");
    await button("Markdown").click();

    await expect
      .element(page.getByRole("textbox"))
      .toHaveValue("## Summary\n\n| Status |\n| --- |\n| Open now |\n\n- [x] Reported\n- [ ] Resolved");

    await button("Visual").click();
    await expect.element(page.getByRole("checkbox", { name: "Reported", exact: false })).toBeChecked();
  },
);

test(
  "picks two columns and three body rows without leaving the slash menu",
  { tags: [Features.Tickets, Features.UiKit, Browsers.Fine] },
  async () => {
    render(<DocumentEditor />);
    const editor = page.getByRole("textbox");
    await editor.click();
    await userEvent.keyboard("/table");
    await expect.element(page.getByRole("option", { name: "Table" })).toBeVisible();
    await userEvent.keyboard("{Enter}");
    await expect.element(page.getByText("Slash / Table / Columns")).toBeVisible();
    await userEvent.keyboard("{ArrowDown}{Enter}");
    await expect.element(page.getByText("Slash / Table / Columns / Rows")).toBeVisible();
    await userEvent.keyboard("{ArrowDown}{ArrowDown}{Enter}");
    await expect.element(page.getByRole("table")).toBeVisible();
    expect(page.getByRole("columnheader").elements()).toHaveLength(2);
    expect(page.getByRole("cell").elements()).toHaveLength(6);
    await userEvent.keyboard("Name");
    await expect.element(page.getByRole("columnheader").first()).toHaveTextContent("Name");
  },
);

test(
  "cancels table sizing without deleting the query",
  { tags: [Features.Tickets, Features.UiKit, Browsers.Fine] },
  async () => {
    render(<DocumentEditor />);
    const editor = page.getByRole("textbox");
    await editor.click();
    await userEvent.keyboard("/table");
    await expect.element(page.getByRole("option", { name: "Table" })).toBeVisible();
    await userEvent.keyboard("{Enter}");
    await expect.element(page.getByRole("option", { name: "1 column" })).toBeVisible();
    await userEvent.keyboard("{Escape}");
    await expect.element(page.getByRole("option", { name: "1 column" })).not.toBeInTheDocument();
    await expect.element(editor).toHaveTextContent("/table");
  },
);
