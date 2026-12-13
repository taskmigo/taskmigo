import { CodeHighlightNode, CodeNode } from "@lexical/code";
import { LinkNode } from "@lexical/link";
import { ListItemNode, ListNode } from "@lexical/list";
import { $convertFromMarkdownString, $convertToMarkdownString, TRANSFORMERS } from "@lexical/markdown";
import { HeadingNode, QuoteNode } from "@lexical/rich-text";
import { createEditor } from "lexical";

export const markdownNodes = [HeadingNode, QuoteNode, ListNode, ListItemNode, LinkNode, CodeNode, CodeHighlightNode];

export function $importMarkdown(value: string) {
  $convertFromMarkdownString(value, TRANSFORMERS);
}

export function $exportMarkdown() {
  return $convertToMarkdownString(TRANSFORMERS);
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
    editor.update(() => $importMarkdown(value), { discrete: true });

    return editor.getEditorState().read($exportMarkdown) === value;
  } catch {
    return false;
  }
}
