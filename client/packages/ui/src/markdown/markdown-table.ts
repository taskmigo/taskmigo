import { markdownTransformers } from "./markdown-transformers";
import { $generateNodesFromMarkdownString, type ElementTransformer } from "@lexical/markdown";
import {
  $createTableNode,
  $createTableCellNode,
  $createTableRowNode,
  $isTableNode,
  $isTableRowNode,
  $isTableCellNode,
  TableCellHeaderStates,
  TableCellNode,
  TableNode,
  TableRowNode,
} from "@lexical/table";
import { $createParagraphNode, $isParagraphNode, type LexicalEditor, type LexicalNode } from "lexical";
import { fromMarkdown } from "mdast-util-from-markdown";
import { gfmTable } from "micromark-extension-gfm-table";
import { gfmTableFromMarkdown } from "mdast-util-gfm-table";
import { safeMarkdownUrl } from "./markdown-url";

export const tableNodes = [TableNode, TableRowNode, TableCellNode];

/** Lexical does not tell assistive technology which cells a header cell describes. */
export function registerTableHeaders(editor: LexicalEditor) {
  return editor.registerMutationListener(
    TableCellNode,
    (mutations) => {
      for (const [key, status] of mutations) {
        const element = status === "destroyed" ? undefined : editor.getElementByKey(key);
        if (element?.tagName === "TH") {
          element.setAttribute("scope", "col");
        }
      }
    },
    { skipInitialization: false },
  );
}

const inline = markdownTransformers.filter((t) => t.type === "text-format" || t.type === "text-match");
const delimiter = { left: ":---", center: ":---:", right: "---:", default: "---" };

function serialize(rows: string[][], align: string[]) {
  const [header = [], ...body] = rows;

  return [header, align, ...body].map((row) => "| " + row.join(" | ") + " |").join("\n");
}

export const tableExport: ElementTransformer = {
  type: "element",
  dependencies: tableNodes,
  regExp: /(?!)/,
  replace: () => false,
  export(node, children) {
    if (!$isTableNode(node)) {
      // oxlint-disable-next-line unicorn/no-null
      return null;
    }
    const rows = node.getChildren().filter((node) => $isTableRowNode(node));

    const align = (rows[0]?.getChildren() ?? [])
      .filter((node) => $isTableCellNode(node))
      .map((cell) => {
        const format = cell.getFormatType();

        return format === "left" || format === "right" || format === "center" ? delimiter[format] : delimiter.default;
      });

    return serialize(
      rows.map((row) =>
        row
          .getChildren()
          .filter((node) => $isTableCellNode(node))
          .map((cell) =>
            cell
              .getChildren()
              .filter((node) => $isParagraphNode(node))
              .map((p) => children(p))
              .join(" ")
              .trim()
              .replaceAll("|", String.raw`\|`),
          ),
      ),
      align,
    );
  },
};

function supported(part: { type: string; url?: string; children?: readonly { type: string }[] }): boolean {
  if (part.type === "html" || part.type === "image" || part.type === "imageReference") {
    return false;
  }
  if (part.type === "link" && !safeMarkdownUrl(part.url ?? "")) {
    return false;
  }

  return part.children?.every((child) => supported(child)) ?? true;
}

// Use GFM block boundaries so pipes in fenced code and escaped separators stay literal.
export function $parseTables(source: string) {
  if (!source.includes("|")) {
    return;
  }
  const tree = fromMarkdown(source, { extensions: [gfmTable()], mdastExtensions: [gfmTableFromMarkdown()] });
  const nodes: LexicalNode[] = [];
  let offset = 0;
  let normalized = "";
  for (const block of tree.children) {
    if (block.type !== "table") {
      continue;
    }
    const before = source.slice(offset, block.position?.start.offset);
    if (before.trim()) {
      nodes.push(...$generateNodesFromMarkdownString(before.trimEnd(), markdownTransformers));
    }
    const table = $createTableNode();
    const align = block.align ?? [];

    // Bound the expansion of sparse input before allocating a rectangular grid.
    if (align.length * block.children.length > 10_000) {
      throw new Error("Table too large for visual editing");
    }

    const rows = block.children.map((row, index) => {
      if (row.children.length > align.length) {
        throw new Error("Extra table cells");
      }
      const tr = $createTableRowNode();
      table.append(tr);

      return align.map((format, column) => {
        const cell = row.children[column];
        const parts = cell?.children ?? [];
        if (!parts.every((part) => supported(part))) {
          throw new Error("Unsupported table content");
        }

        const raw =
          parts.length > 0 ? source.slice(parts[0]?.position?.start.offset, parts.at(-1)?.position?.end.offset) : "";

        const td = $createTableCellNode(index === 0 ? TableCellHeaderStates.ROW : TableCellHeaderStates.NO_STATUS);
        td.setFormat(format ?? "");
        const [paragraph] = $generateNodesFromMarkdownString(raw.replaceAll(String.raw`\|`, "|"), inline);
        td.append(paragraph ?? $createParagraphNode());
        tr.append(td);

        return raw;
      });
    });

    nodes.push(table);

    normalized +=
      before +
      serialize(
        rows,
        align.map((a) => delimiter[a ?? "default"]),
      );

    offset = block.position?.end.offset ?? source.length;
  }
  if (!offset) {
    return;
  }
  const after = source.slice(offset);
  if (after.trim()) {
    nodes.push(...$generateNodesFromMarkdownString(after.trimStart(), markdownTransformers));
  }

  return { nodes, normalized: normalized + (after.trim() ? after : "") };
}
