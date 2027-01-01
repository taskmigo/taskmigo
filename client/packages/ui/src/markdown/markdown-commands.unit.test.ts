import {
  $createParagraphNode,
  $getRoot,
  $getSelection,
  $isElementNode,
  $isRangeSelection,
  createEditor,
} from "lexical";
import { describe, expect, it } from "vitest";
import { $exportMarkdown, $importMarkdown, canRoundTripMarkdown, markdownNodes } from "./markdown-document";
import {
  $availableMarkdownCommands,
  $runMarkdownCommand,
  markdownCommands,
  searchMarkdownCommands,
} from "./markdown-commands";
import { Features } from "../../../../test/tags";

function execute(source: string, id: string, index = 0, selectText = false) {
  const editor = createEditor({
    nodes: markdownNodes,
    onError(error) {
      throw error;
    },
  });

  editor.update(
    () => {
      $importMarkdown(source);
      const block = $getRoot().getChildAtIndex(index);
      if (!$isElementNode(block)) {
        throw new Error("Missing test block");
      }
      if (selectText) {
        block.select(0, block.getChildrenSize());
      } else {
        block.selectEnd();
      }
      expect($runMarkdownCommand(editor, id)).toBe(true);
    },
    { discrete: true },
  );

  return editor.getEditorState().read($exportMarkdown);
}

describe("Markdown command capabilities", { tags: [Features.UiKit] }, () => {
  it.each([
    ["heading-1", "# Text"],
    ["heading-2", "## Text"],
    ["heading-3", "### Text"],
    ["heading-4", "#### Text"],
    ["heading-5", "##### Text"],
    ["heading-6", "###### Text"],
    ["quote", "> Text"],
    ["bullet-list", "- Text"],
    ["numbered-list", "1. Text"],
  ])("exports %s as standard Markdown", (id, expected) => {
    const actual = execute("Text", id);
    expect(actual).toBe(expected);
    expect(canRoundTripMarkdown(actual)).toBe(true);
  });

  it.each([
    ["bold", "**Text**"],
    ["italic", "*Text*"],
    ["strikethrough", "~~Text~~"],
    ["code", "`Text`"],
  ])("formats selected text with %s", (id, expected) => {
    expect(execute("Text", id, 0, true)).toBe(expected);
  });

  it("turns a heading back into text", () => {
    expect(execute("## Text", "paragraph")).toBe("Text");
  });

  it("creates a fenced code block from an empty paragraph", () => {
    const editor = createEditor({ nodes: markdownNodes });

    editor.update(
      () => {
        const paragraph = $createParagraphNode();
        $getRoot().append(paragraph);
        paragraph.selectStart();
        expect($runMarkdownCommand(editor, "code-block")).toBe(true);
        const selection = $getSelection();
        if (!$isRangeSelection(selection)) {
          throw new Error("Missing code block selection");
        }
        selection.insertText("Example code");
      },
      { discrete: true },
    );

    const actual = editor.getEditorState().read($exportMarkdown);
    expect(actual).toBe("```text\nExample code\n```");
    expect(canRoundTripMarkdown(actual)).toBe(true);
  });

  it("adds an editable paragraph below the current block", () => {
    const editor = createEditor({ nodes: markdownNodes });

    editor.update(
      () => {
        $importMarkdown("One");
        $getRoot().selectEnd();
        expect($runMarkdownCommand(editor, "add")).toBe(true);
        const selection = $getSelection();
        if (!$isRangeSelection(selection)) {
          throw new Error("Missing new block selection");
        }
        selection.insertText("Two");
      },
      { discrete: true },
    );

    expect(editor.getEditorState().read($exportMarkdown)).toBe("One\n\nTwo");
  });

  it("duplicates formatted content without sharing its node", () => {
    expect(execute("**Text**", "duplicate")).toBe("**Text**\n\n**Text**");
  });

  it("moves and removes blocks without losing adjacent content", () => {
    expect(execute("One\n\nTwo", "move-up", 1)).toBe("Two\n\nOne");
    expect(execute("One\n\nTwo", "move-down")).toBe("Two\n\nOne");
    expect(execute("One\n\nTwo", "remove")).toBe("Two");
  });

  it("keeps an editable paragraph after removing the only block", () => {
    expect(execute("Text", "remove")).toBe("");
  });

  it("does not offer unrepresentable commands or format an unselected range", () => {
    expect(new Set(markdownCommands.map((command) => command.id)).size).toBe(markdownCommands.length);
    for (const name of ["image", "highlight", "underline", "embed"]) {
      expect(searchMarkdownCommands(name)).toEqual([]);
    }
    const editor = createEditor({ nodes: markdownNodes });

    editor.update(
      () => {
        $importMarkdown("Text");
        $getRoot().selectEnd();
        expect($availableMarkdownCommands().some((command) => command.group === "format")).toBe(false);
        expect($runMarkdownCommand(editor, "code-block")).toBe(false);
      },
      { discrete: true },
    );
  });
});
