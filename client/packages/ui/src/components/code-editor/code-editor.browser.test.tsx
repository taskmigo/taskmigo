import { cleanup, render } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { CodeEditor } from "./CodeEditor";
import { Browsers, Features } from "../../../../../test/tags";

afterEach(cleanup);

const highlight = (source: string) => [{ value: source, className: "property" }];
const complete = async () => [];

test(
  "renders syntax in the editable DOM and preserves source on external reset",
  { tags: [Features.Search, Features.UiKit, Browsers.Fine] },
  async () => {
    const changed = vi.fn();

    const properties = {
      labelledBy: "editor-label",
      describedBy: "editor-hint",
      maxLength: 16_000,
      highlight,
      complete,
      onChange: changed,
    };

    const source = 'object.title == "<tag>"  \n';

    const { container, rerender } = render(
      <>
        <span id="editor-label">Expression</span>
        <span id="editor-hint">Hint</span>
        <CodeEditor {...properties} value={source} cursor={source.length} />
      </>,
    );

    const input = page.getByRole("textbox", { name: "Expression" });
    await expect.element(input).toBeVisible();
    expect(container.querySelector("textarea")).toBeNull();
    expect(container.querySelector("tag")).toBeNull();
    expect(container.querySelector(".cm-content .x-syntax-property")?.textContent).toBe('object.title == "<tag>"  ');

    rerender(
      <>
        <span id="editor-label">Expression</span>
        <span id="editor-hint">Hint</span>
        <CodeEditor {...properties} value="" cursor={0} invalid />
      </>,
    );

    await expect.element(input).toHaveAttribute("aria-invalid", "true");
    expect(changed).not.toHaveBeenCalled();
  },
);

test(
  "inserts the server replacement with native CodeMirror keyboard completion",
  { tags: [Features.Search, Features.UiKit, Browsers.Fine] },
  async () => {
    const changed = vi.fn();
    const source = "object.est";

    render(
      <>
        <span id="editor-label">Expression</span>
        <span id="editor-hint">Hint</span>
        <CodeEditor
          labelledBy="editor-label"
          describedBy="editor-hint"
          maxLength={16_000}
          value={source}
          cursor={source.length}
          highlight={highlight}
          onChange={changed}
          complete={async (value, cursor) =>
            value === source && cursor === source.length
              ? [{ label: "object.estimate", detail: "NUMBER", insertText: "object.estimate", start: 0, end: cursor }]
              : []
          }
        />
      </>,
    );

    const input = page.getByRole("textbox", { name: "Expression" });
    await expect.element(input).toBeVisible();
    (input.element() as HTMLElement).focus();
    const option = page.getByRole("option", { name: /object\.estimate/ });
    await expect.element(option).toBeVisible();
    await userEvent.keyboard("{ArrowDown}");
    await expect.element(option).toHaveAttribute("aria-selected", "true");
    await userEvent.keyboard("{Enter}");
    expect(changed).toHaveBeenLastCalledWith("object.estimate", 15);
  },
);

const suggest = async (value: string, cursor: number) =>
  value.startsWith("object.est")
    ? [{ label: "object.estimate", detail: "NUMBER", insertText: "object.estimate", start: 0, end: cursor }]
    : [];

test(
  "Escape and leaving the editor close the suggestions, and typing opens them again",
  { tags: [Features.Search, Features.UiKit, Browsers.Fine] },
  async () => {
    // Stands for the panel around the editor, which closes on an Escape that reaches it.
    const outside = vi.fn();

    render(
      <div onKeyDown={({ key }) => outside(key)}>
        <MultilineEditor initial="object.est" complete={suggest} />
      </div>,
    );

    const input = page.getByRole("textbox", { name: "Document" });
    const suggestions = page.getByRole("listbox");
    await userEvent.click(input);
    await userEvent.keyboard("{End}i");
    await expect.element(suggestions).toBeVisible();
    const place = JSON.stringify(input.element().getBoundingClientRect());

    await userEvent.keyboard("{Escape}");

    await expect.element(suggestions).not.toBeInTheDocument();
    await expect.element(input).toHaveFocus();
    expect(JSON.stringify(input.element().getBoundingClientRect())).toBe(place);
    expect(outside).not.toHaveBeenCalledWith("Escape");
    await userEvent.keyboard("{Escape}");
    expect(outside).toHaveBeenCalledWith("Escape");

    await userEvent.keyboard("m");
    await expect.element(suggestions).toBeVisible();
    (input.element() as HTMLElement).blur();

    await expect.element(suggestions).not.toBeInTheDocument();
    await expect.element(page.getByRole("status")).toHaveTextContent("object.estim");
  },
);

test(
  "discards late completion results after the draft changes",
  { tags: [Features.Search, Features.UiKit, Browsers.Fine], meta: { testcase: ["SEARCH-TC-0014:64jJ2noU"] } },
  async () => {
    const pending =
      Promise.withResolvers<
        readonly { label: string; detail: string; insertText: string; start: number; end: number }[]
      >();

    const source = "object.est";
    const completion = vi.fn((value: string) => (value === source ? pending.promise : Promise.resolve([])));

    const properties = {
      labelledBy: "editor-label",
      describedBy: "editor-hint",
      maxLength: 16_000,
      highlight,
      complete: completion,
      onChange: vi.fn(),
    };

    const { rerender } = render(
      <>
        <span id="editor-label">Expression</span>
        <span id="editor-hint">Hint</span>
        <CodeEditor {...properties} value={source} cursor={source.length} />
      </>,
    );

    const input = page.getByRole("textbox", { name: "Expression" });
    await expect.element(input).toBeVisible();
    (input.element() as HTMLElement).focus();
    await vi.waitFor(() => expect(completion).toHaveBeenCalled());

    rerender(
      <>
        <span id="editor-label">Expression</span>
        <span id="editor-hint">Hint</span>
        <CodeEditor {...properties} value="false" cursor={5} />
      </>,
    );

    pending.resolve([
      { label: "object.estimate", detail: "NUMBER", insertText: "object.estimate", start: 0, end: source.length },
    ]);

    await pending.promise;
    await expect.element(page.getByRole("option", { name: /object\.estimate/ })).not.toBeInTheDocument();
    expect(properties.onChange).not.toHaveBeenCalled();
  },
);

/** Renders an editor whose second operand has an error, and waits until the error is marked. */
async function renderDiagnostic() {
  const source = 'object.estimate >= "five"';

  const properties = {
    labelledBy: "editor-label",
    describedBy: "editor-hint",
    maxLength: 16_000,
    highlight,
    complete,
    onChange: vi.fn(),
  };

  const { container, rerender } = render(
    <>
      <span id="editor-label">Expression</span>
      <span id="editor-hint">Hint</span>
      <CodeEditor
        {...properties}
        value={source}
        cursor={source.length}
        diagnostics={[{ from: 19, to: 25, severity: "error", message: "Expected a numeric value." }]}
      />
    </>,
  );

  await expect.element(page.getByRole("textbox", { name: "Expression" })).toBeVisible();
  await vi.waitFor(() => expect(container.querySelector(".cm-lintRange-error")?.textContent).toBe('"five"'));

  return { container, rerender, properties };
}

test(
  "renders and clears source-located diagnostics",
  { tags: [Features.Search, Features.UiKit, Browsers.Fine] },
  async () => {
    const { container, rerender, properties } = await renderDiagnostic();

    const underline = page.getByText('"five"');
    await underline.hover();
    await expect.element(page.getByText("Expected a numeric value.")).toBeVisible();

    await page.getByText("Hint").hover();
    await expect.element(page.getByText("Expected a numeric value.")).not.toBeInTheDocument();

    rerender(
      <>
        <span id="editor-label">Expression</span>
        <span id="editor-hint">Hint</span>
        <CodeEditor {...properties} value="true" cursor={4} diagnostics={[]} />
      </>,
    );

    await vi.waitFor(() => expect(container.querySelector(".cm-lintRange-error")).toBeNull());
    await expect.element(page.getByText("Expected a numeric value.")).not.toBeInTheDocument();
  },
);

test("opens a diagnostic with a tap", { tags: [Features.Search, Features.UiKit, Browsers.Touch] }, async () => {
  const { container } = await renderDiagnostic();

  // Dispatch a touch pointer event at the real rendered diagnostic range.
  const mark = container.querySelector(".cm-lintRange-error");
  if (!(mark instanceof HTMLElement)) {
    throw new TypeError("Diagnostic range is missing");
  }

  const bounds = mark.getBoundingClientRect();

  mark.dispatchEvent(
    new PointerEvent("pointerup", {
      bubbles: true,
      pointerType: "touch",
      clientX: bounds.x + bounds.width / 2,
      clientY: bounds.y + bounds.height / 2,
    }),
  );

  await expect.element(page.getByRole("tooltip").getByText("Expected a numeric value.")).toBeVisible();
});

test(
  "rejects a visible completion when its authorization is revoked before selection",
  { tags: [Features.Search, Features.UiKit, Browsers.Fine], meta: { testcase: ["SEARCH-TC-0014:64jJ2noU"] } },
  async () => {
    const changed = vi.fn();
    const source = "object.est";
    let permitted = true;

    render(
      <>
        <span id="editor-label">Expression</span>
        <span id="editor-hint">Hint</span>
        <CodeEditor
          labelledBy="editor-label"
          describedBy="editor-hint"
          maxLength={16_000}
          value={source}
          cursor={source.length}
          highlight={highlight}
          onChange={changed}
          complete={async () => [
            {
              label: "object.estimate",
              detail: "NUMBER",
              insertText: "object.estimate",
              start: 0,
              end: source.length,
              isCurrent: () => permitted,
            },
          ]}
        />
      </>,
    );

    const input = page.getByRole("textbox", { name: "Expression" });

    await expect.element(input).toBeVisible();
    (input.element() as HTMLElement).focus();

    const option = page.getByRole("option", { name: /object\.estimate/ });

    await expect.element(option).toBeVisible();
    await userEvent.keyboard("{ArrowDown}");
    await expect.element(option).toHaveAttribute("aria-selected", "true");

    permitted = false;
    await userEvent.keyboard("{Enter}");

    expect(changed).not.toHaveBeenCalled();
    await expect.element(input).toHaveTextContent(source);
  },
);

const candidate = (label: string, section: string) => ({
  label,
  section,
  detail: "",
  insertText: `${label}()`,
  caret: label.length + 1,
  start: 0,
  end: 1,
});

function MultilineEditor({ initial, ...rest }: { initial: string } & Partial<Parameters<typeof CodeEditor>[0]>) {
  const [source, setSource] = useState({ value: initial, cursor: initial.length });

  return (
    <>
      <span id="editor-label">Document</span>
      <span id="editor-hint">Hint</span>
      <CodeEditor
        multiline
        labelledBy="editor-label"
        describedBy="editor-hint"
        maxLength={16_000}
        highlight={highlight}
        complete={complete}
        {...source}
        {...rest}
        onChange={(value, cursor) => setSource({ value, cursor })}
      />
      <output>{source.value}</output>
    </>
  );
}

describe("a document of several lines", { tags: [Features.Search, Features.UiKit, Browsers.Fine] }, () => {
  test("numbers its lines, pairs brackets and indents between them", async () => {
    const { container } = render(<MultilineEditor initial="" />);
    await page.getByRole("textbox", { name: "Document" }).click();
    await userEvent.keyboard("{{{Enter}a{Enter}[[{Enter}b");

    await expect.element(page.getByRole("status")).toHaveTextContent("{ a [ b ] }");
    expect(container.querySelector("output")?.textContent).toBe("{\n  a\n  [\n    b\n  ]\n}");
    expect(container.querySelectorAll(".cm-lineNumbers .cm-gutterElement").length).toBeGreaterThanOrEqual(6);
  });

  test("takes the preselected candidate with Tab, groups candidates and places the caret inside", async () => {
    const { container } = render(
      <MultilineEditor
        initial=""
        complete={async (value) => (value === "a" ? [candidate("ask", "Used"), candidate("add", "Other")] : [])}
      />,
    );

    await page.getByRole("textbox", { name: "Document" }).click();
    await userEvent.keyboard("a");
    await expect.element(page.getByRole("option", { name: "ask" })).toHaveAttribute("aria-selected", "true");

    expect([...container.querySelectorAll("completion-section")].map(({ textContent }) => textContent)).toEqual([
      "Used",
      "Other",
    ]);

    await userEvent.keyboard("{Tab}");
    await expect.element(page.getByRole("status")).toHaveTextContent("ask()");
    await userEvent.keyboard("x");
    await expect.element(page.getByRole("status")).toHaveTextContent("ask(x)");
  });

  test("shows hints beside the source without making them part of it", async () => {
    const { container } = render(<MultilineEditor initial={'"42",'} hints={[{ at: 4, text: "minh.pham" }]} />);
    await expect.element(page.getByText("minh.pham")).toBeVisible();
    await page.getByRole("textbox", { name: "Document" }).click();
    await userEvent.keyboard("{End} ");
    await expect.element(page.getByRole("status")).toHaveTextContent('"42",');
    expect(container.querySelector("output")?.textContent).toBe('"42", ');
  });
});
