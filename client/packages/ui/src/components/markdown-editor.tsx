"use client";

import { $createHeadingNode, $createQuoteNode, RichTextExtension } from "@lexical/rich-text";
import { INSERT_ORDERED_LIST_COMMAND, INSERT_UNORDERED_LIST_COMMAND } from "@lexical/list";
import { $setBlocksType } from "@lexical/selection";
import { TRANSFORMERS } from "@lexical/markdown";
import { LexicalExtensionComposer } from "@lexical/react/LexicalExtensionComposer";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { ContentEditable } from "@lexical/react/LexicalContentEditable";
import { HistoryPlugin } from "@lexical/react/LexicalHistoryPlugin";
import { ListPlugin } from "@lexical/react/LexicalListPlugin";
import { MarkdownShortcutPlugin } from "@lexical/react/LexicalMarkdownShortcutPlugin";
import { OnChangePlugin } from "@lexical/react/LexicalOnChangePlugin";
import {
  $getSelection,
  $isRangeSelection,
  defineExtension,
  FORMAT_TEXT_COMMAND,
  REDO_COMMAND,
  UNDO_COMMAND,
} from "lexical";
import { Bold, Code, Heading2, Italic, List, ListOrdered, Quote, Redo2, Strikethrough, Undo2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@taskmigo/shadcn/button";
import { Textarea } from "@taskmigo/shadcn/textarea";
import { $exportMarkdown, $importMarkdown, canRoundTripMarkdown, markdownNodes } from "./markdown-document";

const theme = {
  heading: {
    h1: "text-2xl font-semibold tracking-tight",
    h2: "text-lg font-semibold",
    h3: "text-base font-semibold",
    h4: "font-semibold",
    h5: "font-semibold",
    h6: "font-semibold",
  },
  paragraph: "leading-6",
  quote: "border-l-2 pl-4 text-muted-foreground",
  list: { ul: "list-disc pl-6", ol: "list-decimal pl-6", listitem: "pl-1", nested: { listitem: "list-none" } },
  text: {
    bold: "font-bold",
    italic: "italic",
    strikethrough: "line-through",
    code: "rounded-sm bg-muted px-1 font-mono text-sm",
  },
  code: "block overflow-x-auto rounded-md bg-muted p-3 font-mono text-sm whitespace-pre",
  link: "text-primary underline underline-offset-4",
};

function Toolbar() {
  const [editor] = useLexicalComposerContext();
  const dispatch = (command: typeof UNDO_COMMAND, payload?: void) => editor.dispatchCommand(command, payload);
  const actions = [
    {
      label: "Heading",
      icon: Heading2,
      run: () =>
        editor.update(() => {
          const selection = $getSelection();
          if ($isRangeSelection(selection)) {
            $setBlocksType(selection, () => $createHeadingNode("h2"));
          }
        }),
    },
    { label: "Bold", icon: Bold, run: () => editor.dispatchCommand(FORMAT_TEXT_COMMAND, "bold") },
    { label: "Italic", icon: Italic, run: () => editor.dispatchCommand(FORMAT_TEXT_COMMAND, "italic") },
    {
      label: "Strikethrough",
      icon: Strikethrough,
      run: () => editor.dispatchCommand(FORMAT_TEXT_COMMAND, "strikethrough"),
    },
    { label: "Inline code", icon: Code, run: () => editor.dispatchCommand(FORMAT_TEXT_COMMAND, "code") },
    { label: "Bullet list", icon: List, run: () => dispatch(INSERT_UNORDERED_LIST_COMMAND) },
    { label: "Numbered list", icon: ListOrdered, run: () => dispatch(INSERT_ORDERED_LIST_COMMAND) },
    {
      label: "Quote",
      icon: Quote,
      run: () =>
        editor.update(() => {
          const selection = $getSelection();
          if ($isRangeSelection(selection)) {
            $setBlocksType(selection, $createQuoteNode);
          }
        }),
    },
    { label: "Undo", icon: Undo2, run: () => dispatch(UNDO_COMMAND) },
    { label: "Redo", icon: Redo2, run: () => dispatch(REDO_COMMAND) },
  ];
  return (
    <div
      role="group"
      aria-label="Markdown formatting"
      className="order-first flex flex-wrap gap-1 border-b bg-card px-2 py-1"
    >
      {actions.map((action) => (
        <Button
          key={action.label}
          type="button"
          variant="ghost"
          size="icon-sm"
          className="max-md:size-11 pointer-coarse:size-11"
          aria-label={action.label}
          title={action.label}
          onMouseDown={(event) => event.preventDefault()}
          onClick={action.run}
        >
          <action.icon />
        </Button>
      ))}
    </div>
  );
}

function VisualDocument({
  value,
  label,
  onChange,
}: {
  value: string;
  label: string;
  onChange?: (value: string) => void;
}) {
  const editable = onChange !== undefined;
  const [extension] = useState(() =>
    defineExtension({
      name: "taskmigo/markdown",
      dependencies: [RichTextExtension],
      namespace: "TaskmigoMarkdown",
      nodes: () => markdownNodes,
      theme,
      editable,
      $initialEditorState: () => $importMarkdown(value),
    }),
  );
  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <LexicalExtensionComposer
        extension={extension}
        contentEditable={
          <ContentEditable
            aria-label={label}
            className={
              editable
                ? "min-h-96 flex-1 space-y-2 overflow-auto p-4 text-base leading-6 outline-none focus-visible:ring-2 focus-visible:ring-ring/50 lg:min-h-[calc(100dvh-24rem)]"
                : "space-y-2 break-words text-base leading-6 outline-none"
            }
          />
        }
      >
        {editable && <Toolbar />}
        {editable && (
          <>
            <HistoryPlugin />
            <ListPlugin />
            <MarkdownShortcutPlugin transformers={TRANSFORMERS} />
            <OnChangePlugin ignoreSelectionChange onChange={(state) => state.read(() => onChange($exportMarkdown()))} />
          </>
        )}
      </LexicalExtensionComposer>
    </div>
  );
}

export function MarkdownEditor({
  value,
  onChange,
  label,
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
}) {
  const [mode, setMode] = useState<"visual" | "markdown">(() => (canRoundTripMarkdown(value) ? "visual" : "markdown"));
  const [blocked, setBlocked] = useState(false);
  const selectVisual = () => {
    if (!canRoundTripMarkdown(value)) {
      setBlocked(true);
      return;
    }
    setBlocked(false);
    setMode("visual");
  };
  return (
    <div className="flex min-w-0 flex-col overflow-hidden rounded-lg border border-input bg-background">
      <div className="flex flex-wrap items-center gap-1 border-b bg-card px-2 py-1">
        <Button
          type="button"
          size="sm"
          className="max-md:h-11 pointer-coarse:h-11"
          variant={mode === "visual" ? "secondary" : "ghost"}
          aria-pressed={mode === "visual"}
          onClick={selectVisual}
        >
          Visual
        </Button>
        <Button
          type="button"
          size="sm"
          className="max-md:h-11 pointer-coarse:h-11"
          variant={mode === "markdown" ? "secondary" : "ghost"}
          aria-pressed={mode === "markdown"}
          onClick={() => {
            setBlocked(false);
            setMode("markdown");
          }}
        >
          Markdown
        </Button>
      </div>
      {blocked && (
        <p role="status" className="border-b px-4 py-2 text-sm text-muted-foreground">
          This Markdown cannot be converted without changing its source. Continue in Markdown mode.
        </p>
      )}
      {mode === "visual" ? (
        <VisualDocument value={value} label={label} onChange={onChange} />
      ) : (
        <Textarea
          aria-label={label}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="min-h-96 flex-1 resize-y rounded-none border-0 p-4 font-mono text-base leading-6 lg:min-h-[calc(100dvh-22rem)]"
        />
      )}
    </div>
  );
}

export function MarkdownContent({ value }: { value: string }) {
  return canRoundTripMarkdown(value) ? (
    <VisualDocument key={value} value={value} label="Description" />
  ) : (
    <div className="break-words whitespace-pre-wrap">{value}</div>
  );
}
