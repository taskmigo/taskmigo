import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { button, DocumentEditor } from "./test/DocumentEditor";
import { Browsers, Features } from "../../../../test/tags";

afterEach(cleanup);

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
