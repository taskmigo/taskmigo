"use client";

import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import {
  LexicalTypeaheadMenuPlugin,
  MenuOption,
  useBasicTypeaheadTriggerMatch,
} from "@lexical/react/LexicalTypeaheadMenuPlugin";
import { $getNodeByKey, $getRoot, $getSelection, $isParagraphNode, $isRangeSelection, $setSelection, type RangeSelection } from "lexical";
import { Plus } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Button } from "@taskmigo/shadcn/button";
import { Input } from "@taskmigo/shadcn/input";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@taskmigo/shadcn/popover";
import { $availableMarkdownCommands, $runMarkdownCommand, markdownCommands, searchMarkdownCommands } from "./markdown-commands";

class SlashOption extends MenuOption {
  constructor(readonly command: (typeof markdownCommands)[number]) {
    super(command.id);
  }
}

export function MarkdownSlashCommands() {
  const [editor] = useLexicalComposerContext();
  const [query, setQuery] = useState<string | null>(null);
  const matchSlash = useBasicTypeaheadTriggerMatch("/", { minLength: 0, allowWhitespace: true });
  const trigger = useCallback(
    (text: string) => {
      const match = matchSlash(text, editor);
      const selection = $getSelection();
      if (!match || match.leadOffset !== 0 || !$isRangeSelection(selection)) return null;
      const block = selection.anchor.getNode().getTopLevelElement();
      return $isParagraphNode(block) && block.getTextContent() === match.replaceableString ? match : null;
    },
    [editor, matchSlash],
  );
  const options = useMemo(
    () => searchMarkdownCommands(query ?? "", markdownCommands.filter((command) => command.group === "block"))
      .map((command) => new SlashOption(command)),
    [query],
  );
  return (
    <LexicalTypeaheadMenuPlugin
      onQueryChange={setQuery}
      triggerFn={trigger}
      options={options}
      anchorClassName="z-50"
      onSelectOption={(option, queryNode, close) => {
        if (!queryNode) return;
        editor.update(() => {
          const block = queryNode.getTopLevelElement();
          if (!$isParagraphNode(block)) return;
          queryNode.remove();
          block.selectStart();
          $runMarkdownCommand(editor, option.command.id);
          close();
        });
      }}
      menuRenderFn={(anchor, { options: entries, selectedIndex, setHighlightedIndex, selectOptionAndCleanUp }) =>
        anchor.current && entries.length > 0
          ? createPortal(
              <div id="typeahead-menu" role="listbox" aria-label="Markdown block commands" className="max-h-64 w-64 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-md border bg-popover p-1 text-popover-foreground shadow-md">
                {entries.map((entry, index) => (
                  <Button
                    key={entry.key}
                    ref={entry.setRefElement}
                    id={"typeahead-item-" + index}
                    role="option"
                    aria-selected={selectedIndex === index}
                    type="button"
                    tabIndex={-1}
                    variant={selectedIndex === index ? "secondary" : "ghost"}
                    className="w-full justify-start max-md:h-11 pointer-coarse:h-11"
                    onMouseDown={(event) => event.preventDefault()}
                    onMouseEnter={() => setHighlightedIndex(index)}
                    onClick={() => selectOptionAndCleanUp(entry)}
                  >
                    {entry.command.label}
                  </Button>
                ))}
              </div>,
              anchor.current,
            )
          : null
      }
    />
  );
}

interface SelectionPosition {
  top: number;
  left: number;
}

export function MarkdownCommandControls() {
  const [editor] = useLexicalComposerContext();
  const savedSelection = useRef<RangeSelection | null>(null);
  const [available, setAvailable] = useState<string[]>([]);
  const [position, setPosition] = useState<SelectionPosition | null>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  useEffect(() => {
    const updatePosition = () => {
      const root = editor.getRootElement();
      const selection = window.getSelection();
      if (!root || !selection || selection.isCollapsed || !selection.anchorNode || !root.contains(selection.anchorNode) || !selection.focusNode || !root.contains(selection.focusNode) || selection.rangeCount === 0) {
        setPosition(null);
        return;
      }
      const rect = selection.getRangeAt(0).getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > window.innerHeight) {
        setPosition(null);
        return;
      }
      const top = rect.top >= 56 ? rect.top - 52 : Math.min(rect.bottom + 8, window.innerHeight - 56);
      const left = Math.max(8, Math.min(rect.left, window.innerWidth - 320));
      setPosition((previous) => previous?.top === top && previous.left === left ? previous : { top, left });
    };
    const unregister = editor.registerUpdateListener(({ editorState }) => {
      editorState.read(() => {
        const selection = $getSelection();
        if (!$isRangeSelection(selection)) return;
        savedSelection.current = selection.clone();
        const ids = $availableMarkdownCommands().map((command) => command.id);
        setAvailable((previous) => previous.join() === ids.join() ? previous : ids);
      });
      updatePosition();
    });
    document.addEventListener("selectionchange", updatePosition);
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    return () => {
      unregister();
      document.removeEventListener("selectionchange", updatePosition);
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [editor]);

  const run = (id: string) => {
    setOpen(false);
    editor.update(() => {
      const selection = savedSelection.current;
      if (selection && $getNodeByKey(selection.anchor.key) && $getNodeByKey(selection.focus.key)) {
        $setSelection(selection.clone());
      } else {
        $getRoot().selectEnd();
      }
      $runMarkdownCommand(editor, id);
    });
    editor.focus();
  };
  const commands = markdownCommands.filter((command) => available.includes(command.id));
  const menu = searchMarkdownCommands(query, commands);
  const formats = commands.filter((command) => command.group === "format");
  return (
    <>
      <div className="order-first flex items-center border-b px-2 py-1">
        <Popover open={open} onOpenChange={(next) => { setOpen(next); setQuery(""); }}>
          <PopoverTrigger render={<Button type="button" variant="ghost" size="sm" className="max-md:h-11 pointer-coarse:h-11" />}>
            <Plus /> Block commands
          </PopoverTrigger>
          <PopoverContent align="start" className="gap-2" finalFocus={false}>
            <PopoverTitle>Markdown commands</PopoverTitle>
            <Input aria-label="Search Markdown commands" placeholder="Search commands" value={query} onChange={(event) => setQuery(event.target.value)} />
            <div className="max-h-64 overflow-y-auto">
              {menu.length === 0 && <p className="px-2 py-1 text-sm text-muted-foreground">{commands.length ? "No matching commands." : "Place the cursor in a block to see available commands."}</p>}
              {menu.map((command) => (
                <Button key={command.id} type="button" variant="ghost" className="w-full justify-start max-md:h-11 pointer-coarse:h-11" onClick={() => run(command.id)}>
                  {command.label}
                </Button>
              ))}
            </div>
          </PopoverContent>
        </Popover>
      </div>
      {position && !open && formats.length > 0 &&
        createPortal(
          <div role="group" aria-label="Selection formatting" className="fixed z-50 flex max-w-[calc(100vw-1rem)] flex-wrap rounded-md border bg-popover p-1 shadow-md" style={position}>
            {formats.map((command) => (
              <Button key={command.id} type="button" size="sm" variant="ghost" className="max-md:h-11 pointer-coarse:h-11" onMouseDown={(event) => event.preventDefault()} onClick={() => run(command.id)}>
                {command.label}
              </Button>
            ))}
          </div>,
          document.body,
        )}
    </>
  );
}
