import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { button, DocumentEditor } from "./test/DocumentEditor";
import { Browsers, Features } from "../../../../test/tags";

// The viewport and the pointer outlive a test, and a pointer that rests over the command menu moves its selection.
afterEach(async () => {
  cleanup();
  await page.viewport(1024, 768);
});

const editor = page.getByRole("textbox", { name: "Description" });
const height = () => editor.element().getBoundingClientRect().height;
const shadowOf = (element: Element) => getComputedStyle(element).boxShadow;
const overflow = () => editor.element().scrollHeight - editor.element().clientHeight;

async function selectLine(text: string) {
  await userEvent.click(page.getByText(text));
  await userEvent.keyboard("{Home}{Shift>}{End}{/Shift}");
}

async function expectSelectionFormats(width: number) {
  await page.viewport(width, 768);
  render(<DocumentEditor source="## New heading" />);
  const formats = page.getByRole("group", { name: "Selection formatting" });
  await expect.element(formats).not.toBeInTheDocument();
  await selectLine("New heading");
  await expect.element(formats).toBeVisible();

  await expect
    .poll(() => {
      const text = getSelection()!.getRangeAt(0).getBoundingClientRect();
      const menu = formats.element().getBoundingClientRect();

      return (
        (menu.bottom <= text.top + 1 || menu.top >= text.bottom - 1) && menu.left >= 0 && menu.right <= innerWidth + 1
      );
    })
    .toBe(true);

  await userEvent.click(button("Bold"));
  await expect.element(page.getByRole("heading").getByText("New heading")).toHaveClass("font-semibold");
  await selectLine("New heading");
  await userEvent.click(button("Block commands"));
  await userEvent.fill(page.getByRole("textbox", { name: "Search Markdown commands" }), "duplicate");
  await userEvent.click(button("Duplicate block"));

  await expect.poll(() => page.getByRole("heading", { level: 2 }).elements()).toHaveLength(2);
  await userEvent.click(button("Markdown"));
  await expect.element(editor).toHaveValue("## **New heading**\n\n## **New heading**");
  await expect.element(page.getByText("38 characters")).toBeVisible();
}

function expectInWindow(element: Element) {
  const { top, bottom, left, right } = element.getBoundingClientRect();

  expect(top).toBeGreaterThanOrEqual(0);
  expect(left).toBeGreaterThanOrEqual(0);
  expect(bottom).toBeLessThanOrEqual(innerHeight);
  expect(right).toBeLessThanOrEqual(innerWidth);
}

async function expectGrowth(width: number) {
  await page.viewport(width, 768);
  const long = Array.from({ length: 30 }, (_, index) => `Paragraph ${index + 1}`).join("\n\n");
  render(<DocumentEditor />);
  await expect.element(editor).toBeVisible();
  const emptyVisual = height();
  await userEvent.click(button("Markdown"));
  const emptySource = height();

  await userEvent.fill(editor, long);

  // The oldest supported browsers keep the source at its smallest height and scroll inside it.
  await expect
    .poll(() => height() > emptySource + 100 && overflow() <= 1)
    .toBe(CSS.supports("field-sizing", "content"));

  await userEvent.click(button("Visual"));
  await expect.element(page.getByText("Paragraph 30")).toBeVisible();
  expect(height()).toBeGreaterThan(emptyVisual + 100);
  expect(overflow()).toBeLessThanOrEqual(1);

  await userEvent.click(button("Markdown"));
  await expect.element(editor).toHaveValue(long);
  await userEvent.fill(editor, "Short");
  await expect.poll(height).toBeCloseTo(emptySource, 0);

  await userEvent.click(button("Visual"));
  await expect.poll(height).toBeCloseTo(emptyVisual, 0);
}

describe(
  "the Markdown editor",
  { tags: [Features.Tickets, Features.UiKit], meta: { requirement: ["TICKET-UI-0002"] } },
  () => {
    test(
      "the slash menu filters its commands by what follows the slash",
      {
        tags: [Browsers.Fine],
        meta: { requirement: ["TICKET-UI-0002"], testcase: ["TICKET-FORMS-TC-0003:VPREmhqS"] },
      },
      async () => {
        render(<DocumentEditor />);
        const hint = page.getByText("Write something, or type / for commands...");
        await expect.element(hint).toBeVisible();
        await expect.element(page.getByText("0 characters")).toBeVisible();
        await userEvent.click(editor);
        await userEvent.keyboard("/");
        await expect.element(hint).not.toBeInTheDocument();
        await expect.element(page.getByRole("option", { name: "Heading 1" })).toBeVisible();

        await userEvent.keyboard("heading 2");

        await expect.element(page.getByRole("option", { name: "Heading 1" })).not.toBeInTheDocument();
        await expect.element(page.getByRole("option", { name: "Heading 2" })).toBeVisible();
        await expect.element(editor).toHaveTextContent("/heading 2");
      },
    );

    test(
      "the arrow keys and Enter choose a command, which turns the line into its block",
      {
        tags: [Browsers.Fine],
        meta: { requirement: ["TICKET-UI-0002"], testcase: ["TICKET-FORMS-TC-0003:VPREmhqS"] },
      },
      async () => {
        render(<DocumentEditor />);
        await userEvent.click(editor);
        await userEvent.keyboard("/");
        await expect.element(page.getByRole("option", { name: "Text", selected: true })).toBeVisible();

        for (const name of ["Heading 1", "Heading 2"]) {
          await userEvent.keyboard("{ArrowDown}");
          await expect.element(page.getByRole("option", { name, selected: true })).toBeVisible();
        }

        await userEvent.keyboard("{Enter}New heading");

        await expect.element(page.getByRole("heading", { level: 2 })).toHaveTextContent("New heading");
        await userEvent.click(button("Markdown"));
        await expect.element(editor).toHaveValue("## New heading");
      },
    );

    const selectionTitle = "a selection offers formats beside it at a width of %d, and commands for its block";

    test.each([1024])(
      selectionTitle,
      {
        tags: [Browsers.Fine],
        meta: { requirement: ["TICKET-UI-0002"], testcase: ["TICKET-FORMS-TC-0005:7WFvMjnE"] },
      },
      expectSelectionFormats,
    );

    test.each([390])(
      selectionTitle,
      {
        tags: [Browsers.Touch],
        meta: { requirement: ["TICKET-UI-0002"], testcase: ["TICKET-FORMS-TC-0006:x6d2AgGe"] },
      },
      expectSelectionFormats,
    );

    test(
      "tapping a command after a slash turns the paragraph into its block, and typing goes on",
      {
        tags: [Browsers.Touch],
        meta: { requirement: ["TICKET-UI-0002"], testcase: ["TICKET-FORMS-TC-0004:3GCllaxP"] },
      },
      async () => {
        await page.viewport(390, 844);
        render(<DocumentEditor />);
        await userEvent.click(editor);
        await userEvent.keyboard("/");

        await userEvent.click(page.getByRole("option", { name: "Heading 2" }));

        await expect.element(editor).toHaveFocus();
        await userEvent.keyboard("New heading");
        await expect.element(page.getByRole("heading", { level: 2 })).toHaveTextContent("New heading");
        await userEvent.click(button("Markdown"));
        await expect.element(editor).toHaveValue("## New heading");
      },
    );

    test(
      "the mode icons of a phone keep their names, and stay in view and work while a long text is scrolled",
      {
        tags: [Browsers.Touch],
        meta: { requirement: ["TICKET-UI-0002"], testcase: ["TICKET-FORMS-TC-0009:uNemQ3-v"] },
      },
      async () => {
        await page.viewport(390, 844);
        const long = Array.from({ length: 60 }, (_, index) => `Paragraph ${index + 1}`).join("\n\n");
        render(<DocumentEditor source={long} />);
        await expect.element(page.getByText("Paragraph 60")).toBeInTheDocument();

        globalThis.scrollTo(0, document.documentElement.scrollHeight / 2);
        expect(globalThis.scrollY).toBeGreaterThan(400);
        expectInWindow(button("Visual").element());
        expectInWindow(button("Markdown").element());

        await userEvent.click(button("Markdown"));
        await expect.element(editor).toHaveValue(long);
        expectInWindow(button("Visual").element());

        await userEvent.click(button("Visual"));
        await expect.element(page.getByText("Paragraph 60")).toBeInTheDocument();
      },
    );

    const growthTitle = "both modes grow with the text at a width of %d, never scroll inside and keep it";
    test.each([1024])(growthTitle, { tags: [Browsers.Fine] }, expectGrowth);
    test.each([390])(growthTitle, { tags: [Browsers.Touch] }, expectGrowth);

    test.each(["Visual", "Markdown"])(
      "focus in %s mode marks the whole editor, not the text alone",
      { tags: [Browsers.Fine] },
      async (mode) => {
        const { container } = render(
          <>
            <input aria-label="Title" />
            <DocumentEditor />
          </>,
        );

        const frame = container.querySelector("[data-markdown-editor]")!;
        await userEvent.click(button(mode));
        await expect.poll(() => shadowOf(frame)).not.toMatch(/0px 0px 0px 2px/);

        await userEvent.click(editor);

        await expect.element(editor).toHaveFocus();
        await expect.poll(() => shadowOf(frame)).toMatch(/0px 0px 0px 2px/);
        expect(shadowOf(editor.element())).not.toMatch(/0px 0px 0px [1-9]/);

        const title = page.getByRole("textbox", { name: "Title" });
        await userEvent.click(title);

        await expect.poll(() => shadowOf(frame)).not.toMatch(/0px 0px 0px 2px/);
        await userEvent.keyboard("Login fails for new people");
        await expect.element(title).toHaveValue("Login fails for new people");
      },
    );
  },
);
