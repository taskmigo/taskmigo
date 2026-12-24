import { $createTableNodeWithDimensions, $getTableCellNodeFromLexicalNode } from "@lexical/table";
import { $createCodeNode } from "@lexical/code";
import { $insertList } from "@lexical/list";
import { $createHeadingNode, $createQuoteNode, $isHeadingNode, $isQuoteNode } from "@lexical/rich-text";
import { $setBlocksType } from "@lexical/selection";
import {
  $createParagraphNode,
  $deepCopy,
  $getRoot,
  $getSelection,
  $isElementNode,
  $isParagraphNode,
  $isRangeSelection,
  type ElementNode,
  type LexicalEditor,
  type RangeSelection,
  REDO_COMMAND,
  UNDO_COMMAND,
} from "lexical";

type CommandGroup = "block" | "format" | "action" | "history";

interface CommandContext {
  selection: RangeSelection;
  block: ElementNode;
  cell: boolean;
  textBlock: boolean;
}

interface MarkdownCommand {
  id: string;
  label: string;
  group: CommandGroup;
  available: (context: CommandContext) => boolean;
  $run: (context: CommandContext, editor: LexicalEditor, size?: { rows: number; columns: number }) => void;
}

function $context(): CommandContext | undefined {
  const selection = $getSelection();
  if (!$isRangeSelection(selection)) {
    return;
  }
  const block = selection.anchor.getNode().getTopLevelElement();
  if (!$isElementNode(block) || !block.is(selection.focus.getNode().getTopLevelElement())) {
    return;
  }

  return {
    cell: !!$getTableCellNodeFromLexicalNode(block),
    selection,
    block,
    textBlock: $isParagraphNode(block) || $isHeadingNode(block) || $isQuoteNode(block),
  };
}

const textBlock = (context: CommandContext) => !context.cell && context.textBlock;

const convertibleBlock = (context: CommandContext) =>
  textBlock(context) && !context.block.getTextContent().includes("\n");

const selectedText = (context: CommandContext) =>
  context.textBlock && !context.selection.isCollapsed() && !context.selection.getTextContent().includes("\n");

const always = () => true;

function dispatchHistory(editor: LexicalEditor, command: typeof UNDO_COMMAND, payload?: void) {
  editor.dispatchCommand(command, payload);
}

// This registry is the capability boundary for all command entry points.
export const markdownCommands: readonly MarkdownCommand[] = [
  {
    id: "paragraph",
    label: "Text",
    group: "block",
    available: convertibleBlock,
    $run: ({ selection }) => $setBlocksType(selection, $createParagraphNode),
  },
  ...(["h1", "h2", "h3", "h4", "h5", "h6"] as const).map((tag): MarkdownCommand => ({
    id: "heading-" + tag.slice(1),
    label: "Heading " + tag.slice(1),
    group: "block",
    available: convertibleBlock,
    $run: ({ selection }) => $setBlocksType(selection, () => $createHeadingNode(tag)),
  })),
  {
    id: "bullet-list",
    label: "Bulleted list",
    group: "block",
    available: convertibleBlock,
    $run: () => $insertList("bullet"),
  },
  {
    id: "numbered-list",
    label: "Numbered list",
    group: "block",
    available: convertibleBlock,
    $run: () => $insertList("number"),
  },
  {
    id: "quote",
    label: "Quote",
    group: "block",
    available: convertibleBlock,
    $run: ({ selection }) => $setBlocksType(selection, $createQuoteNode),
  },
  {
    id: "code-block",
    label: "Code block",
    group: "block",
    available: ({ block, cell }) => !cell && $isParagraphNode(block) && block.getTextContentSize() === 0,
    $run: ({ selection }) => $setBlocksType(selection, () => $createCodeNode("text")),
  },
  {
    id: "table",
    label: "Table",
    group: "block",
    available: ({ cell, block }) => !cell && $isParagraphNode(block) && block.isEmpty(),
    $run: ({ block }, _, size) => {
      const table = $createTableNodeWithDimensions((size?.rows ?? 2) + 1, size?.columns ?? 2, {
        rows: true,
        columns: false,
      });

      block.replace(table);
      table.selectStart();
    },
  },
  ...(
    [
      ["bold", "Bold"],
      ["italic", "Italic"],
      ["strikethrough", "Strikethrough"],
      ["code", "Inline code"],
    ] as const
  ).map(([format, label]): MarkdownCommand => ({
    id: format,
    label,
    group: "format",
    available: selectedText,
    $run: ({ selection }) => selection.formatText(format),
  })),
  {
    id: "add",
    label: "Add block below",
    group: "action",
    available: ({ cell }) => !cell,
    $run: ({ block }) => block.insertAfter($createParagraphNode()).selectStart(),
  },
  {
    id: "duplicate",
    label: "Duplicate block",
    group: "action",
    available: textBlock,
    $run: ({ block }) => block.insertAfter($deepCopy(block)).selectEnd(),
  },
  {
    id: "remove",
    label: "Remove block",
    group: "action",
    available: ({ cell }) => !cell,
    $run: ({ block }) => {
      const next = block.getNextSibling() ?? block.getPreviousSibling();
      if (next) {
        next.selectEnd();
      } else {
        const paragraph = $createParagraphNode();
        $getRoot().append(paragraph);
        paragraph.selectStart();
      }
      block.remove();
    },
  },
  {
    id: "move-up",
    label: "Move block up",
    group: "action",
    available: (context) => textBlock(context) && context.block.getPreviousSibling() != undefined,
    $run: ({ block }) => {
      block.getPreviousSibling()?.insertBefore(block);
      block.selectEnd();
    },
  },
  {
    id: "move-down",
    label: "Move block down",
    group: "action",
    available: (context) => textBlock(context) && context.block.getNextSibling() != undefined,
    $run: ({ block }) => {
      block.getNextSibling()?.insertAfter(block);
      block.selectEnd();
    },
  },
  {
    id: "undo",
    label: "Undo",
    group: "history",
    available: always,
    $run: (_, editor) => {
      dispatchHistory(editor, UNDO_COMMAND);
    },
  },
  {
    id: "redo",
    label: "Redo",
    group: "history",
    available: always,
    $run: (_, editor) => {
      dispatchHistory(editor, REDO_COMMAND);
    },
  },
];

export function $availableMarkdownCommands() {
  const context = $context();

  return context ? markdownCommands.filter((command) => command.available(context)) : [];
}

export function $runMarkdownCommand(editor: LexicalEditor, id: string, size?: { rows: number; columns: number }) {
  const context = $context();
  const command = markdownCommands.find((candidate) => candidate.id === id);
  if (!context || !command || !command.available(context)) {
    return false;
  }
  command.$run(context, editor, size);

  return true;
}

/// Matches the command id and its displayed name; `labelOf` supplies a translated name.
export function searchMarkdownCommands(
  query: string,
  commands: readonly MarkdownCommand[] = markdownCommands,
  labelOf: (command: MarkdownCommand) => string = (command) => command.label,
) {
  const needle = query.trim().toLowerCase();

  return commands.filter((command) => (labelOf(command) + " " + command.id).toLowerCase().includes(needle));
}
