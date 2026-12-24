import { $createCodeNode } from "@lexical/code";
import { $createHorizontalRuleNode, HorizontalRuleNode } from "@lexical/extension";
import { $createLinkNode } from "@lexical/link";
import { $createListItemNode, $createListNode, type ListNode } from "@lexical/list";
import {
  $createHeadingNode,
  $createQuoteContainerNode,
  $createQuoteNode,
  QuoteContainerNode,
} from "@lexical/rich-text";
import { $createTableCellNode, $createTableNode, $createTableRowNode, TableCellHeaderStates } from "@lexical/table";
import {
  $createLineBreakNode,
  $createParagraphNode,
  $createTextNode,
  $generateNodesFromRawText,
  $getRoot,
  type LexicalNode,
  type TextFormatType,
} from "lexical";
import type { Definition, FootnoteDefinition, List, ListItem, Nodes, PhrasingContent, RootContent, Table } from "mdast";
import { fromMarkdown } from "mdast-util-from-markdown";
import { gfmFromMarkdown } from "mdast-util-gfm";
import { gfm } from "micromark-extension-gfm";
import { markdownNodes } from "./markdown-document";
import { safeMarkdownUrl } from "./markdown-url";

/** The Visual mode nodes, and the blocks that only the read-only view formats. */
export const markdownReaderNodes = [...markdownNodes, QuoteContainerNode, HorizontalRuleNode];

const maximumPaddedCells = 10_000;

interface References {
  links: Map<string, Definition>;
  notes: Map<string, FootnoteDefinition>;
  /** Cited footnotes in the order of their numbers. */
  cited: Set<string>;
}

interface InlineContext {
  formats: readonly TextFormatType[];
  insideLink: boolean;
}

function collectDefinitions(node: Nodes, references: References) {
  if (node.type === "definition" && !references.links.has(node.identifier)) {
    references.links.set(node.identifier, node);
  }
  if (node.type === "footnoteDefinition" && !references.notes.has(node.identifier)) {
    references.notes.set(node.identifier, node);
  }
  if ("children" in node) {
    for (const child of node.children) {
      collectDefinitions(child, references);
    }
  }
}

function $text(value: string, { formats }: InlineContext) {
  const text = $createTextNode(value);
  for (const format of formats) {
    text.toggleFormat(format);
  }

  return text;
}

// Visual mode shows a single newline as a line break, so the reader does too.
function $lines(value: string, context: InlineContext): LexicalNode[] {
  return value
    .split(/\r\n|\r|\n/)
    .flatMap((line, index) => [
      ...(index > 0 ? [$createLineBreakNode()] : []),
      ...(line === "" ? [] : [$text(line, context)]),
    ]);
}

function $link(url: string, title: string | null | undefined, children: LexicalNode[], { insideLink }: InlineContext) {
  const safe = insideLink ? "" : safeMarkdownUrl(url);

  return safe ? [$createLinkNode(safe, title ? { title } : {}).append(...children)] : children;
}

function $inline(node: PhrasingContent, references: References, context: InlineContext): LexicalNode[] {
  const $children = (children: PhrasingContent[], inner = context) =>
    children.flatMap((child) => $inline(child, references, inner));

  const $formatted = (children: PhrasingContent[], format: TextFormatType) =>
    $children(children, {
      ...context,
      formats: context.formats.includes(format) ? context.formats : [...context.formats, format],
    });

  // Link to the image. Loading it would disclose the viewer's network address to its host.
  const $image = (url: string, alt: string | null | undefined, title: string | null | undefined) =>
    $link(url, title, [$text(alt || "Image reference", context)], context);

  switch (node.type) {
    case "text":
    case "html": {
      return $lines(node.value, context);
    }
    case "strong": {
      return $formatted(node.children, "bold");
    }
    case "emphasis": {
      return $formatted(node.children, "italic");
    }
    case "delete": {
      return $formatted(node.children, "strikethrough");
    }
    case "inlineCode": {
      return [$text(node.value, { ...context, formats: [...context.formats, "code"] })];
    }
    case "break": {
      return [$createLineBreakNode()];
    }
    case "link": {
      return $link(node.url, node.title, $children(node.children, { ...context, insideLink: true }), context);
    }
    case "linkReference": {
      const target = references.links.get(node.identifier);

      return $link(
        target?.url ?? "",
        target?.title,
        $children(node.children, { ...context, insideLink: true }),
        context,
      );
    }
    case "image": {
      return $image(node.url, node.alt, node.title);
    }
    case "imageReference": {
      const target = references.links.get(node.identifier);

      return $image(target?.url ?? "", node.alt, target?.title);
    }
    case "footnoteReference": {
      references.cited.add(node.identifier);
      const number = [...references.cited].indexOf(node.identifier) + 1;

      return [$text(String(number), { ...context, formats: [...context.formats, "superscript"] })];
    }
  }
}

const plain: InlineContext = { formats: [], insideLink: false };

function $inlines(children: PhrasingContent[], references: References) {
  return children.flatMap((child) => $inline(child, references, plain));
}

// Lexical keeps a nested list in its own item after the item it belongs to.
function $appendItem(list: ListNode, item: ListItem, references: References) {
  const checked = list.getListType() === "check" ? item.checked === true : undefined;
  let current = $createListItemNode(checked);
  list.append(current);
  for (const block of item.children) {
    if (block.type === "list") {
      current = $createListItemNode();
      list.append(current.append(...$lists(block, references)));
    } else if (block.type === "paragraph") {
      if (!current.isEmpty()) {
        current.append($createLineBreakNode());
      }
      current.append(...$inlines(block.children, references));
    } else {
      current.append(...$block(block, references));
    }
  }
}

// A Lexical list holds either tasks or ordinary items, so a mixed list becomes several lists.
function $lists(node: List, references: References) {
  const lists: ListNode[] = [];
  const ordinary = node.ordered ? "number" : "bullet";
  for (const [index, item] of node.children.entries()) {
    const type = typeof item.checked === "boolean" ? "check" : ordinary;
    let list = lists.at(-1);
    if (list?.getListType() !== type) {
      list = $createListNode(type, type === "number" ? (node.start ?? 1) + index : undefined);
      lists.push(list);
    }
    $appendItem(list, item, references);
  }

  return lists;
}

function $table(node: Table, references: References) {
  const align = node.align ?? [];
  // Bound the expansion of short rows to a rectangular grid.
  const padded = align.length * node.children.length <= maximumPaddedCells;

  return $createTableNode().append(
    ...node.children.map((row, rowIndex) =>
      $createTableRowNode().append(
        ...(padded ? align : row.children).map((_, column) => {
          const header = rowIndex === 0 ? TableCellHeaderStates.ROW : TableCellHeaderStates.NO_STATUS;

          return $createTableCellNode(header)
            .setFormat(align[column] ?? "")
            .append($createParagraphNode().append(...$inlines(row.children[column]?.children ?? [], references)));
        }),
      ),
    ),
  );
}

function $block(node: RootContent, references: References): LexicalNode[] {
  switch (node.type) {
    case "paragraph": {
      return [$createParagraphNode().append(...$inlines(node.children, references))];
    }
    case "heading": {
      return [$createHeadingNode(`h${node.depth}`).append(...$inlines(node.children, references))];
    }
    case "blockquote": {
      const [first, ...rest] = node.children;
      if (first?.type === "paragraph" && rest.length === 0) {
        return [$createQuoteNode().append(...$inlines(first.children, references))];
      }

      return [$createQuoteContainerNode().append(...$blocks(node.children, references))];
    }
    case "list": {
      return $lists(node, references);
    }
    case "code": {
      return [$createCodeNode(node.lang ?? undefined).append(...$generateNodesFromRawText(node.value))];
    }
    case "table": {
      return [$table(node, references)];
    }
    case "thematicBreak": {
      return [$createHorizontalRuleNode()];
    }
    case "html": {
      return [$createParagraphNode().append(...$lines(node.value, plain))];
    }
    // Definitions are not shown, and the parser never puts the rest directly in a block.
    case "definition":
    case "footnoteDefinition":
    case "yaml":
    case "listItem":
    case "tableRow":
    case "tableCell":
    case "text":
    case "strong":
    case "emphasis":
    case "delete":
    case "inlineCode":
    case "break":
    case "link":
    case "linkReference":
    case "image":
    case "imageReference":
    case "footnoteReference": {
      return [];
    }
  }
}

function $blocks(children: RootContent[], references: References) {
  return children.flatMap((child) => $block(child, references));
}

function $footnotes(references: References): LexicalNode[] {
  if (references.cited.size === 0) {
    return [];
  }
  const list = $createListNode("number");
  // A note can cite another note, which adds to the set during this loop.
  for (const identifier of references.cited) {
    const children = references.notes.get(identifier)?.children ?? [];
    $appendItem(list, { type: "listItem", children }, references);
  }

  return [$createHorizontalRuleNode(), list];
}

/**
 * Fills the root with every CommonMark and GFM block. Visual mode imports only what it can write
 * back unchanged and leaves the rest as text, so reading needs its own import into the same nodes.
 */
export function $readMarkdown(source: string) {
  const tree = fromMarkdown(source, { extensions: [gfm()], mdastExtensions: [gfmFromMarkdown()] });
  const references: References = { links: new Map(), notes: new Map(), cited: new Set() };
  collectDefinitions(tree, references);
  const blocks = $blocks(tree.children, references);

  $getRoot()
    .clear()
    .append(...blocks, ...$footnotes(references));
}
