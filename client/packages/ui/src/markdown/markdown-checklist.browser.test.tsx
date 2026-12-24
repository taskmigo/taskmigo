import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { MarkdownContent } from "./MarkdownContent";
import { MarkdownEditor } from "./MarkdownEditor";

afterEach(cleanup);

const source = "## Recovery\n\n- [x] Reported\n- [ ] Investigating\n\n## Notes\n\n- Ordinary";

function checklist(root: Element) {
  const items = [...root.querySelectorAll("li")];
  const first = items[0]!.getBoundingClientRect();
  const heading = root.querySelector("h2")!.getBoundingClientRect();

  return items.slice(0, 2).map((item) => {
    const box = item.getBoundingClientRect();
    const marker = getComputedStyle(item.querySelector("[aria-hidden=true]") ?? item, "::before");
    const range = document.createRange();
    range.selectNodeContents(item.lastChild!);

    return {
      bullet: getComputedStyle(item).listStyleType,
      offset: box.top - first.top,
      headingGap: first.top - heading.bottom,
      indent: range.getBoundingClientRect().left - heading.left,
      height: box.height,
      check: marker.content,
      size: marker.width,
      background: marker.backgroundColor,
      border: marker.border,
      color: marker.color,
    };
  });
}

test.each(["light", "dark"])("matches Visual checklist geometry and colors in %s mode", (theme) => {
  const { container } = render(
    <div className={theme}>
      <MarkdownContent value={source} />
      <MarkdownEditor value={source} onChange={() => {}} label="Description" />
    </div>,
  );

  const reader = container.querySelector("[data-markdown-document]")!;
  const editor = container.querySelector("[data-lexical-editor]")!;
  expect(checklist(reader)).toEqual(checklist(editor));
  expect(reader.querySelectorAll("input[type=checkbox]:disabled")).toHaveLength(2);
  expect(reader.querySelector("[contenteditable]")).toBeNull();
  expect(checklist(reader)[0]).toMatchObject({ bullet: "none", size: "20px", indent: 28 });
  expect(getComputedStyle(reader.querySelectorAll("li")[2]!).listStyleType).toBe("disc");
});
