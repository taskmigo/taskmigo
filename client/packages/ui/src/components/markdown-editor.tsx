"use client";

import { RichTextExtension } from "@lexical/rich-text";
import { TRANSFORMERS } from "@lexical/markdown";
import { LexicalExtensionComposer } from "@lexical/react/LexicalExtensionComposer";
import { ContentEditable } from "@lexical/react/LexicalContentEditable";
import { HistoryPlugin } from "@lexical/react/LexicalHistoryPlugin";
import { ListPlugin } from "@lexical/react/LexicalListPlugin";
import { MarkdownShortcutPlugin } from "@lexical/react/LexicalMarkdownShortcutPlugin";
import { OnChangePlugin } from "@lexical/react/LexicalOnChangePlugin";
import { defineExtension, type EditorThemeClasses } from "lexical";
import { useMemo, useState } from "react";
import { Button } from "@taskmigo/shadcn/button";
import { Textarea } from "@taskmigo/shadcn/textarea";
import { $exportMarkdown, $importMarkdown, canRoundTripMarkdown, markdownNodes } from "./markdown-document";
import { MarkdownCommandControls, MarkdownSlashCommands } from "./markdown-command-controls";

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

  // LexicalExtensionComposer rebuilds the editor if contentEditable changes.
  // Keep this element stable across controlled Markdown updates.
  const contentEditable = useMemo(
    () => (
      <ContentEditable
        aria-label={label}
        className="min-h-96 min-w-0 flex-1 space-y-4 overflow-auto p-4 text-base leading-6 break-words outline-none focus-visible:ring-2 focus-visible:ring-ring/50 lg:min-h-[calc(100dvh-24rem)]"
      />
    ),
    [label],
  );

  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <LexicalExtensionComposer extension={extension} contentEditable={contentEditable}>
        <MarkdownCommandControls />
        <MarkdownSlashCommands />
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
