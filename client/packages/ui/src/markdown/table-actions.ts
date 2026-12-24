import {
  $createTableCellNode,
  $createTableRowNode,
  $getNodeTriplet,
  $isTableRowNode,
  $isTableCellNode,
  TableCellHeaderStates,
  type TableCellNode,
} from "@lexical/table";
import { $createParagraphNode } from "lexical";

function $newCell(header = false) {
  return $createTableCellNode(header ? TableCellHeaderStates.ROW : TableCellHeaderStates.NO_STATUS).append(
    $createParagraphNode(),
  );
}

export function $tableActions(cell: TableCellNode) {
  const [, row, table] = $getNodeTriplet(cell);
  const column = cell.getIndexWithinParent();
  const header = row.getIndexWithinParent() === 0;
  const rows = table.getChildren().filter((node) => $isTableRowNode(node));
  const cells = row.getChildren().filter((node) => $isTableCellNode(node));
  function insertRow(after: boolean) {
    const next = $createTableRowNode();
    for (const c of cells) {
      next.append($newCell().setFormat(c.getFormatType()));
    }
    if (after) {
      row.insertAfter(next);
    } else {
      row.insertBefore(next);
    }
    next.getChildAtIndex(column)?.selectStart();
  }
  function insertColumn(after: boolean) {
    for (const [index, r] of rows.entries()) {
      const next = $newCell(index === 0);
      const current = r.getChildAtIndex(column);
      if (after) {
        current?.insertAfter(next);
      } else {
        current?.insertBefore(next);
      }
      if (r.is(row)) {
        next.selectStart();
      }
    }
  }
  function align(format: "left" | "center" | "right" | "") {
    for (const r of rows) {
      const c = r.getChildAtIndex(column);
      if ($isTableCellNode(c)) {
        c.setFormat(format);
      }
    }
  }

  return [
    { id: "rowAbove", label: "Insert row above", enabled: !header, run: () => insertRow(false) },
    { id: "rowBelow", label: "Insert row below", run: () => insertRow(true) },
    { id: "columnLeft", label: "Insert column left", run: () => insertColumn(false) },
    { id: "columnRight", label: "Insert column right", run: () => insertColumn(true) },
    ...(["", "left", "center", "right"] as const).map((format) => ({
      id: "align-" + (format || "default"),
      label: "Align " + (format || "default"),
      run: () => align(format),
      selected: cell.getFormatType() === format,
    })),
    {
      id: "deleteRow",
      label: "Delete row",
      enabled: !header,
      run: () => {
        const target = row.getNextSibling() ?? row.getPreviousSibling();
        row.remove();
        if ($isTableRowNode(target)) {
          target.getChildAtIndex(column)?.selectStart();
        }
      },
    },
    {
      id: "deleteColumn",
      label: "Delete column",
      enabled: cells.length > 1,
      run: () => {
        const target = cell.getNextSibling() ?? cell.getPreviousSibling();
        for (const r of rows) {
          r.getChildAtIndex(column)?.remove();
        }
        target?.selectStart();
      },
    },
    {
      id: "leave",
      label: "Leave table",
      run: () => (table.getNextSibling() ?? table.insertAfter($createParagraphNode())).selectStart(),
    },
    { id: "deleteTable", label: "Delete table", run: () => table.replace($createParagraphNode()).selectStart() },
  ].filter((action) => !("enabled" in action) || action.enabled);
}
