import { CodeHighlightNode, CodeNode } from "@lexical/code";
import { LinkNode } from "@lexical/link";
import { ListItemNode, ListNode } from "@lexical/list";
import { $convertFromMarkdownString, $convertToMarkdownString, TRANSFORMERS } from "@lexical/markdown";
import { HeadingNode, QuoteNode } from "@lexical/rich-text";
import { tableNodes, tableExport, $parseTables } from "./markdown-table";
import { $getRoot, createEditor } from "lexical";

export const markdownNodes = [
  ...tableNodes,
  HeadingNode,
  QuoteNode,
  ListNode,
  ListItemNode,
  LinkNode,
  CodeNode,
  CodeHighlightNode,
];

export function $importMarkdown(value: string) {
  const parsed = $parseTables(value);
  if (parsed) {
    $getRoot()
      .clear()
      .append(...parsed.nodes);

    return parsed.normalized;
  }
  $convertFromMarkdownString(value, TRANSFORMERS);

  return value;
}

export function $exportMarkdown() {
  return $convertToMarkdownString([tableExport, ...TRANSFORMERS]);
}

export function canRoundTripMarkdown(value: string) {
  const editor = createEditor({
    namespace: "TaskmigoMarkdownValidation",
    nodes: markdownNodes,
    onError(error) {
      throw error;
    },
  });

  try {
    let expected = value;

    editor.update(
      () => {
        expected = $importMarkdown(value);
      },
      { discrete: true },
    );

    return editor.getEditorState().read($exportMarkdown) === expected;
  } catch {
    return false;
  }
}
