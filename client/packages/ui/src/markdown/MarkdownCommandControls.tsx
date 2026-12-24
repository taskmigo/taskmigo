"use client";

import { Popover as PopoverPrimitive } from "@base-ui/react/popover";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import {
  LexicalTypeaheadMenuPlugin,
  MenuOption,
  useBasicTypeaheadTriggerMatch,
} from "@lexical/react/LexicalTypeaheadMenuPlugin";
import {
  $getNodeByKey,
  $getRoot,
  $getSelection,
  $isParagraphNode,
  $isRangeSelection,
  $setSelection,
  type RangeSelection,
} from "lexical";
import { $getTableCellNodeFromLexicalNode } from "@lexical/table";
import { Dialog, DialogContent, DialogTitle } from "../entries/dialog";
import { Ellipsis } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Button } from "../components/button";
import { useUiLabels } from "../labels/UiLabels";
import { Input } from "@taskmigo/shadcn/input";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@taskmigo/shadcn/popover";
import {
  $availableMarkdownCommands,
  $runMarkdownCommand,
  markdownCommands,
  searchMarkdownCommands,
} from "./markdown-commands";

class SlashOption extends MenuOption {
  constructor(readonly command: (typeof markdownCommands)[number]) {
    super(command.id);
  }
}

export function MarkdownSlashCommands() {
  const labels = useUiLabels().markdown;
  const [editor] = useLexicalComposerContext();
  const [query, setQuery] = useState("");

  const [target, setTarget] = useState<string>();
  const matchSlash = useBasicTypeaheadTriggerMatch("/", { minLength: 0, allowWhitespace: true });

  const onQueryChange = useCallback((value: string | null) => setQuery(value ?? ""), []);

  const trigger = useCallback(
    (text: string) => {
      const match = matchSlash(text, editor);
      const selection = $getSelection();
      if (!match || match.leadOffset !== 0 || !$isRangeSelection(selection) || editor.isComposing()) {
        return matchSlash("", editor);
      }
      const block = selection.anchor.getNode().getTopLevelElement();

      return $isParagraphNode(block) && !$getTableCellNodeFromLexicalNode(block) && block.getTextContent() === text
        ? match
        : matchSlash("", editor);
    },
    [editor, matchSlash],
  );

  const options = useMemo(
    () =>
      searchMarkdownCommands(
        query,
        markdownCommands.filter((command) => command.group === "block"),
        (command) => labels.command(command.id, command.label),
      ).map((command) => new SlashOption(command)),
    [query, labels],
  );

  return (
    <>
      <Dialog
        open={!!target}
        onOpenChange={(next) => {
          if (!next) {
            setTarget(undefined);
          }
        }}
      >
        <DialogContent finalFocus={false}>
          <DialogTitle>{labels.command("table", "Table")}</DialogTitle>
          <form
            className="grid gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              event.stopPropagation();
              const data = new FormData(event.currentTarget);
              setTarget(undefined);

              editor.update(
                () => {
                  const block = target && $getNodeByKey(target);
                  if (!block || !$isParagraphNode(block)) {
                    return;
                  }
                  block.selectStart();

                  $runMarkdownCommand(editor, "table", {
                    rows: Number(data.get("rows")),
                    columns: Number(data.get("columns")),
                  });
                },
                { onUpdate: () => editor.focus() },
              );
            }}
          >
            <label>
              {labels.command("columns", "Columns")}
              <Input type="number" required min={1} max={30} name="columns" defaultValue={2} />
            </label>
            <label>
              {labels.command("rows", "Body rows")}
              <Input type="number" required min={0} max={100} name="rows" defaultValue={2} />
            </label>
            <Button type="submit">{labels.command("insert", "Insert table")}</Button>
          </form>
        </DialogContent>
      </Dialog>
      <LexicalTypeaheadMenuPlugin
        onQueryChange={onQueryChange}
        triggerFn={trigger}
        options={options}
        anchorClassName="z-50"
        onSelectOption={(option, queryNode, close) => {
          if (!queryNode) {
            return;
          }
          // Lexical invokes this handler inside its own editor update.
          const block = queryNode.getTopLevelElement();
          if (!$isParagraphNode(block)) {
            return;
          }
          queryNode.remove();
          block.selectStart();
          if (option.command.id === "table") {
            setTarget(block.getKey());
          } else {
            $runMarkdownCommand(editor, option.command.id);
          }
          close();
        }}
        menuRenderFn={(anchor, { options: entries, selectedIndex, setHighlightedIndex, selectOptionAndCleanUp }) =>
          anchor.current && entries.length > 0
            ? createPortal(
                <div className="max-h-64 w-64 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-md border bg-popover p-1 text-popover-foreground shadow-md">
                  {entries.map((entry, index) => (
                    <div
                      key={entry.key}
                      ref={entry.setRefElement}
                      id={"typeahead-item-" + index}
                      role="option"
                      aria-selected={selectedIndex === index}
                    >
                      <Button
                        type="button"
                        tabIndex={-1}
                        variant={selectedIndex === index ? "secondary" : "ghost"}
                        className="w-full justify-start max-md:h-11 pointer-coarse:h-11"
                        onMouseDown={(event) => event.preventDefault()}
                        onMouseEnter={() => setHighlightedIndex(index)}
                        onClick={() => selectOptionAndCleanUp(entry)}
                      >
                        {labels.command(entry.command.id, entry.command.label)}
                      </Button>
                    </div>
                  ))}
                </div>,
                anchor.current,
              )
            : /* Lexical requires a null menu when there are no options. */
              // oxlint-disable-next-line unicorn/no-null
              null
        }
      />
    </>
  );
}

interface SelectionAnchor {
  range: Range;
  contextElement: HTMLElement;
  getBoundingClientRect: () => DOMRect;
}

export function MarkdownCommandControls() {
  const labels = useUiLabels().markdown;
  const [editor] = useLexicalComposerContext();
  const savedSelection = useRef<RangeSelection>(undefined);
  const [available, setAvailable] = useState<string[]>([]);
  const [anchor, setAnchor] = useState<SelectionAnchor>();
  const [open, setOpen] = useState(false);
  const menuOpen = useRef(false);
  const [query, setQuery] = useState("");

  useEffect(() => {
    const updateAnchor = () => {
      const root = editor.getRootElement();
      const selection = globalThis.getSelection();
      if (
        !root ||
        !selection ||
        selection.isCollapsed ||
        !selection.anchorNode ||
        !root.contains(selection.anchorNode) ||
        !selection.focusNode ||
        !root.contains(selection.focusNode) ||
        selection.rangeCount === 0
      ) {
        if (!menuOpen.current) {
          setAnchor(undefined);
        }

        return;
      }
      const range = selection.getRangeAt(0).cloneRange();

      setAnchor((previous) =>
        previous?.contextElement === root &&
        previous.range.startContainer === range.startContainer &&
        previous.range.startOffset === range.startOffset &&
        previous.range.endContainer === range.endContainer &&
        previous.range.endOffset === range.endOffset
          ? previous
          : { range, contextElement: root, getBoundingClientRect: () => range.getBoundingClientRect() },
      );
    };

    const unregister = editor.registerUpdateListener(({ editorState }) => {
      editorState.read(() => {
        const selection = $getSelection();
        if (!$isRangeSelection(selection)) {
          return;
        }
        savedSelection.current = selection.clone();
        const ids = $availableMarkdownCommands().map((command) => command.id);
        setAvailable((previous) => (previous.join(",") === ids.join(",") ? previous : ids));
      });

      updateAnchor();
    });

    document.addEventListener("selectionchange", updateAnchor);

    return () => {
      unregister();
      document.removeEventListener("selectionchange", updateAnchor);
    };
  }, [editor]);

  const run = (id: string) => {
    menuOpen.current = false;
    setOpen(false);

    editor.update(
      () => {
        const selection = savedSelection.current;
        if (selection && $getNodeByKey(selection.anchor.key) && $getNodeByKey(selection.focus.key)) {
          $setSelection(selection.clone());
        } else {
          $getRoot().selectEnd();
        }
        $runMarkdownCommand(editor, id);
      },
      { discrete: true, onUpdate: () => editor.focus() },
    );
  };

  const availableIds = new Set(available);
  const commands = markdownCommands.filter((command) => availableIds.has(command.id));
  const menu = searchMarkdownCommands(query, commands, (command) => labels.command(command.id, command.label));
  const formats = commands.filter((command) => command.group === "format");

  return (
    <>
      {anchor && (open || commands.length > 0) && (
        <Popover
          open
          onOpenChange={(next) => {
            if (!next && !menuOpen.current) {
              setAnchor(undefined);
            }
          }}
        >
          <PopoverPrimitive.Portal>
            <PopoverPrimitive.Positioner
              anchor={anchor}
              side="top"
              align="start"
              sideOffset={8}
              collisionPadding={8}
              collisionAvoidance={{ side: "flip", align: "shift", fallbackAxisSide: "none" }}
              positionMethod="fixed"
              className="isolate z-50 data-[anchor-hidden]:invisible"
            >
              <PopoverPrimitive.Popup
                aria-label={labels.selectionCommands}
                initialFocus={false}
                finalFocus={false}
                className="max-h-(--available-height) w-max max-w-[calc(100vw-1rem)] overflow-y-auto rounded-md border bg-popover text-popover-foreground shadow-md outline-hidden"
              >
                <div role="group" aria-label={labels.selectionFormatting} className="flex flex-wrap p-1">
                  {formats.map((command) => (
                    <Button
                      key={command.id}
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="max-md:h-11 pointer-coarse:h-11"
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => run(command.id)}
                    >
                      {labels.command(command.id, command.label)}
                    </Button>
                  ))}
                  <Popover
                    open={open}
                    onOpenChange={(next) => {
                      menuOpen.current = next;
                      setOpen(next);
                      setQuery("");
                    }}
                  >
                    <PopoverTrigger
                      render={
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          iconOnly
                          aria-label={labels.blockCommands}
                          className="max-md:size-11 pointer-coarse:size-11"
                          onMouseDown={(event) => event.preventDefault()}
                        />
                      }
                    >
                      <Ellipsis aria-hidden="true" />
                    </PopoverTrigger>
                    <PopoverContent align="start" className="gap-2" finalFocus={false}>
                      <PopoverTitle>{labels.commandsTitle}</PopoverTitle>
                      <Input
                        aria-label={labels.searchCommands}
                        placeholder={labels.searchPlaceholder}
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                      />
                      <div className="max-h-64 overflow-y-auto">
                        {menu.length === 0 && (
                          <p className="px-2 py-1 text-sm text-muted-foreground">
                            {commands.length > 0 ? labels.noMatchingCommands : labels.noAvailableCommands}
                          </p>
                        )}
                        {menu.map((command) => (
                          <Button
                            key={command.id}
                            type="button"
                            variant="ghost"
                            className="w-full justify-start max-md:h-11 pointer-coarse:h-11"
                            onClick={() => run(command.id)}
                          >
                            {labels.command(command.id, command.label)}
                          </Button>
                        ))}
                      </div>
                    </PopoverContent>
                  </Popover>
                </div>
              </PopoverPrimitive.Popup>
            </PopoverPrimitive.Positioner>
          </PopoverPrimitive.Portal>
        </Popover>
      )}
    </>
  );
}
