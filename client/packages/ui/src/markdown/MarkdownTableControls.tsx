import { $isCodeNode } from "@lexical/code";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import {
  TableCellNode,
  $getTableCellNodeFromLexicalNode,
  $getNodeTriplet,
  $isTableCellNode,
  $isTableRowNode,
  $isTableSelection,
} from "@lexical/table";
import {
  $getSelection,
  $isRangeSelection,
  $getNodeByKey,
  $createParagraphNode,
  $insertNodes,
  COMMAND_PRIORITY_CRITICAL,
  KEY_TAB_COMMAND,
  KEY_ENTER_COMMAND,
  KEY_DOWN_COMMAND,
  PASTE_COMMAND,
  HISTORY_PUSH_TAG,
  mergeRegister,
} from "lexical";
import { useEffect, useRef, useState } from "react";
import { Popover, PopoverContent, PopoverTrigger, PopoverTitle } from "@taskmigo/shadcn/popover";
import { Button } from "../components/button";
import { useUiLabels } from "../labels/UiLabels";
import { $tableActions } from "./table-actions";
import { $parseTables } from "./markdown-table";
import { canRoundTripMarkdown } from "./markdown-document";

function $cell() {
  const selection = $getSelection();

  return $isRangeSelection(selection) ? $getTableCellNodeFromLexicalNode(selection.anchor.getNode()) : undefined;
}

export function MarkdownTableControls() {
  const [editor] = useLexicalComposerContext();
  const { command } = useUiLabels().markdown;

  const [active, setActive] = useState<{
    key: string;
    actions: { id: string; label: string; selected: boolean | undefined }[];
  }>();

  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(
    () =>
      mergeRegister(
        editor.registerMutationListener(
          TableCellNode,
          (mutations) => {
            for (const [key, status] of mutations) {
              if (status === "destroyed") {
                continue;
              }
              const element = editor.getElementByKey(key);
              if (element?.tagName === "TH") {
                element.setAttribute("scope", "col");
              }
            }
          },
          { skipInitialization: false },
        ),
        editor.registerUpdateListener(({ editorState }) =>
          editorState.read(() => {
            const cell = $cell();
            if (!cell) {
              if ($getSelection()) {
                setActive(undefined);
              }

              return;
            }
            const key = cell.getKey();

            const actions = $tableActions(cell).map((action) => ({
              id: action.id,
              label: action.label,
              selected: "selected" in action ? action.selected : undefined,
            }));

            setActive((previous) =>
              previous?.key === key && JSON.stringify(previous.actions) === JSON.stringify(actions)
                ? previous
                : { key, actions },
            );
          }),
        ),
        editor.registerCommand(
          KEY_DOWN_COMMAND,
          (event) => {
            if (!event.altKey || event.key !== "F10" || !$cell()) {
              return false;
            }
            event.preventDefault();
            trigger.current?.focus();

            return true;
          },
          COMMAND_PRIORITY_CRITICAL,
        ),
        editor.registerCommand(
          KEY_ENTER_COMMAND,
          (event) => {
            if (!$cell() || editor.isComposing() || event?.isComposing) {
              return false;
            }
            event?.preventDefault();

            return true;
          },
          COMMAND_PRIORITY_CRITICAL,
        ),
        editor.registerCommand(
          KEY_TAB_COMMAND,
          (event) => {
            const cell = $cell();
            if (!cell || editor.isComposing() || event.isComposing) {
              return false;
            }
            event.preventDefault();
            const [, row, table] = $getNodeTriplet(cell);
            const previous = event.shiftKey;
            const next = previous ? cell.getPreviousSibling() : cell.getNextSibling();
            const adjacent = previous ? row.getPreviousSibling() : row.getNextSibling();
            if (next) {
              next.selectStart();
            } else if ($isTableRowNode(adjacent)) {
              if (previous) {
                adjacent.selectEnd();
              } else {
                adjacent.selectStart();
              }
            } else if (previous) {
              (table.getPreviousSibling() ?? table.insertBefore($createParagraphNode())).selectEnd();
            } else {
              (table.getNextSibling() ?? table.insertAfter($createParagraphNode())).selectStart();
            }

            return true;
          },
          COMMAND_PRIORITY_CRITICAL,
        ),
        editor.registerCommand(
          PASTE_COMMAND,
          (event) => {
            if (!("clipboardData" in event) || !event.clipboardData) {
              return false;
            }
            const text = event.clipboardData.getData("text/plain");
            const selection = $getSelection();
            if ($isTableSelection(selection)) {
              event.preventDefault();

              return true;
            }
            if (!$isRangeSelection(selection)) {
              return false;
            }
            if ($cell()) {
              event.preventDefault();
              if (text) {
                selection.insertText(text.replaceAll(/[\r\n]+/g, " "));
              }

              return true;
            }
            if (!text.includes("|") && !/<table[\s>]/i.test(event.clipboardData.getData("text/html"))) {
              return false;
            }
            event.preventDefault();
            if (!text) {
              return true;
            }
            // #654: A code block needs the literal source, including pipes and the delimiter row.
            if ($isCodeNode(selection.anchor.getNode().getTopLevelElement())) {
              selection.insertRawText(text);

              return true;
            }
            const source = text.replaceAll("\r\n", "\n").trimEnd();
            const parsed = canRoundTripMarkdown(source) ? $parseTables(source) : undefined;
            if (parsed) {
              $insertNodes(parsed.nodes);
            } else {
              selection.insertRawText(text);
            }

            return true;
          },
          COMMAND_PRIORITY_CRITICAL,
        ),
      ),
    [editor],
  );

  if (!active) {
    return;
  }
  const title = command("tableActions", "Table actions");

  return (
    <div className="sticky bottom-2 z-10 flex justify-end px-2">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          render={
            <Button
              ref={trigger}
              type="button"
              variant="secondary"
              size="sm"
              className="max-md:h-11 pointer-coarse:h-11"
              aria-keyshortcuts="Alt+F10"
            />
          }
        >
          {title}
        </PopoverTrigger>
        <PopoverContent align="end" finalFocus={false} className="max-h-80 overflow-y-auto">
          <PopoverTitle>{title}</PopoverTitle>
          {active.actions.map((action) => (
            <Button
              type="button"
              key={action.id}
              size="sm"
              variant="ghost"
              className="justify-start max-md:h-11 pointer-coarse:h-11"
              aria-pressed={action.selected}
              onClick={() => {
                setOpen(false);

                editor.update(
                  () => {
                    const cell = $getNodeByKey(active.key);
                    if (!$isTableCellNode(cell)) {
                      return;
                    }
                    cell.selectStart();

                    $tableActions(cell)
                      .find((item) => item.id === action.id)
                      ?.run();
                  },
                  { tag: HISTORY_PUSH_TAG, onUpdate: () => editor.focus() },
                );
              }}
            >
              {command(action.id, action.label)}
            </Button>
          ))}
        </PopoverContent>
      </Popover>
    </div>
  );
}
