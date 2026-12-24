import { markdownTransformers } from "./markdown-transformers";
import { CodeHighlightNode, CodeNode } from "@lexical/code";
import { LinkNode } from "@lexical/link";
import { ListItemNode, ListNode } from "@lexical/list";
import { $convertFromMarkdownString, $convertToMarkdownString } from "@lexical/markdown";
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

export function $importMarkdown(source: string) {
  const value = source.replaceAll("\r\n", "\n");
  const parsed = $parseTables(value);
  if (parsed) {
    $getRoot()
      .clear()
      .append(...parsed.nodes);

    return parsed.normalized;
  }
  $convertFromMarkdownString(value, markdownTransformers);

  return value;
}

export function $exportMarkdown() {
  return $convertToMarkdownString([tableExport, ...markdownTransformers]);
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
