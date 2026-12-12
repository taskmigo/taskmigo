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
  type EditorThemeClasses,
  FORMAT_TEXT_COMMAND,
  REDO_COMMAND,
  UNDO_COMMAND,
} from "lexical";
import { Bold, Code, Heading2, Italic, List, ListOrdered, Quote, Redo2, Strikethrough, Undo2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@taskmigo/shadcn/button";
import { Textarea } from "@taskmigo/shadcn/textarea";
import { $exportMarkdown, $importMarkdown, canRoundTripMarkdown, markdownNodes } from "./markdown-document";

// Lexical owns editable node presentation; use the shared design tokens and
// the native renderer's measured heading scale without depending on its internals.
const theme = {
  paragraph: "leading-6",
  heading: {
    h1: "text-3xl font-semibold",
    h2: "text-2xl font-semibold",
    h3: "text-xl font-semibold",
    h4: "text-lg font-semibold",
    h5: "text-base font-semibold",
    h6: "text-sm font-semibold",
  },
  quote: "border-l-4 border-border pl-4 text-muted-foreground",
  link: "text-primary underline",
  list: {
    ul: "list-inside list-disc space-y-1",
    ol: "list-inside list-decimal space-y-1",
    nested: { listitem: "list-none pl-6" },
  },
  text: {
    bold: "font-semibold",
    italic: "italic",
    strikethrough: "line-through",
    code: "rounded bg-muted px-1.5 font-mono text-sm",
  },
  code: "block max-w-full overflow-x-auto rounded-lg border bg-muted p-3 font-mono text-sm whitespace-pre",
} satisfies EditorThemeClasses;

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
  onChange: (value: string) => void;
}) {
  const [extension] = useState(() =>
    defineExtension({
      name: "taskmigo/markdown",
      dependencies: [RichTextExtension],
      namespace: "TaskmigoMarkdown",
      nodes: () => markdownNodes,
      theme,
      editable: true,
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
            className="min-h-96 min-w-0 flex-1 space-y-4 overflow-auto p-4 text-base leading-6 break-words outline-none focus-visible:ring-2 focus-visible:ring-ring/50 lg:min-h-[calc(100dvh-24rem)]"
          />
        }
      >
        <Toolbar />
        <HistoryPlugin />
        <ListPlugin />
        <MarkdownShortcutPlugin transformers={TRANSFORMERS} />
        <OnChangePlugin ignoreSelectionChange onChange={(state) => state.read(() => onChange($exportMarkdown()))} />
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
