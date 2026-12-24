"use client";

import { markdownTransformers } from "./markdown-transformers";
import { RichTextExtension } from "@lexical/rich-text";
import { $getTableCellNodeFromLexicalNode } from "@lexical/table";
import type { Transformer } from "@lexical/markdown";
import { LexicalExtensionComposer } from "@lexical/react/LexicalExtensionComposer";
import { ContentEditable } from "@lexical/react/LexicalContentEditable";
import { TablePlugin } from "@lexical/react/LexicalTablePlugin";
import { MarkdownTableControls } from "./MarkdownTableControls";
import { HistoryPlugin } from "@lexical/react/LexicalHistoryPlugin";
import { CheckListPlugin } from "@lexical/react/LexicalCheckListPlugin";
import { ListPlugin } from "@lexical/react/LexicalListPlugin";
import { MarkdownShortcutPlugin } from "@lexical/react/LexicalMarkdownShortcutPlugin";
import { OnChangePlugin } from "@lexical/react/LexicalOnChangePlugin";
import { defineExtension, type EditorThemeClasses } from "lexical";
import { useMemo, useState } from "react";
import { CodeXml, Eye } from "lucide-react";
import { Button } from "../components/button";
import { useUiLabels } from "../labels/UiLabels";
import { Textarea } from "@taskmigo/shadcn/textarea";
import { countCharacters } from "@taskmigo/foundation/text";
import { $exportMarkdown, $importMarkdown, canRoundTripMarkdown, markdownNodes } from "./markdown-document";
import { MarkdownCommandControls, MarkdownSlashCommands } from "./MarkdownCommandControls";

// Lexical owns editable node presentation; use the shared design tokens and
// the native renderer's measured heading scale without depending on its internals.
const theme = {
  table: "border-collapse",
  tableScrollableWrapper: "max-w-full overflow-x-auto",
  tableCell: "min-w-28 border border-border p-2 align-top",
  tableCellHeader: "bg-muted font-semibold",
  tableCellSelected: "bg-accent",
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
    checklist: "list-none",
    listitemChecked:
      "relative list-none ps-7 before:absolute before:start-0 before:top-0.5 before:size-5 before:cursor-pointer before:rounded-sm before:bg-primary before:text-center before:leading-5 before:text-primary-foreground before:content-['✓']",
    listitemUnchecked:
      "relative list-none ps-7 before:absolute before:start-0 before:top-0.5 before:size-5 before:cursor-pointer before:rounded-sm before:border before:border-foreground before:content-['']",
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

const shortcuts = markdownTransformers.map((transformer): Transformer => {
  if (transformer.type === "element") {
    return {
      ...transformer,
      replace: (...arguments_: Parameters<typeof transformer.replace>) =>
        $getTableCellNodeFromLexicalNode(arguments_[0]) ? false : transformer.replace(...arguments_),
    };
  }
  if (transformer.type === "multiline-element") {
    return {
      ...transformer,
      replace: (...arguments_: Parameters<typeof transformer.replace>) =>
        $getTableCellNodeFromLexicalNode(arguments_[0]) ? false : transformer.replace(...arguments_),
    };
  }

  return transformer;
});

function VisualDocument({
  value,
  label,
  onChange,
}: {
  value: string;
  label: string;
  onChange: (value: string) => void;
}) {
  const labels = useUiLabels().markdown;

  const [{ extension, restoreSource }] = useState(() => {
    let canonical = value;

    const extension = defineExtension({
      name: "taskmigo/markdown",
      dependencies: [RichTextExtension],
      namespace: "TaskmigoMarkdown",
      nodes: () => markdownNodes,
      theme,
      editable: true,
      $initialEditorState: () => {
        canonical = $importMarkdown(value);
      },
    });

    return { extension, restoreSource: (edited: string) => (edited === canonical ? value : edited) };
  });

  // LexicalExtensionComposer rebuilds the editor if contentEditable changes.
  // Keep this element stable across controlled Markdown updates.
  const contentEditable = useMemo(
    () => (
      <ContentEditable
        data-markdown-input
        aria-label={label}
        aria-placeholder={labels.placeholder}
        placeholder={
          <div className="pointer-events-none absolute inset-x-4 top-4 text-base leading-6 text-muted-foreground sm:inset-x-5 sm:top-5">
            {labels.placeholder}
          </div>
        }
        className="min-h-40 min-w-0 space-y-4 overflow-x-auto p-4 text-base leading-6 break-words outline-none sm:p-5"
      />
    ),
    [label, labels.placeholder],
  );

  return (
    <div className="relative min-w-0 flex-1">
      <LexicalExtensionComposer extension={extension} contentEditable={contentEditable}>
        <MarkdownCommandControls />
        <MarkdownSlashCommands />
        <TablePlugin hasCellMerge={false} hasCellBackgroundColor={false} hasHorizontalScroll hasTabHandler={false} />
        <MarkdownTableControls />
        <HistoryPlugin />
        <ListPlugin />
        <CheckListPlugin />
        <MarkdownShortcutPlugin transformers={shortcuts} />
        <OnChangePlugin
          ignoreSelectionChange
          onChange={(state) =>
            state.read(() => {
              const edited = $exportMarkdown();
              onChange(restoreSource(edited));
            })
          }
        />
      </LexicalExtensionComposer>
    </div>
  );
}

export function MarkdownEditor({
  value,
  onChange,
  label,
  required = false,
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
  required?: boolean;
}) {
  const labels = useUiLabels().markdown;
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
    <div
      data-markdown-editor
      className="flex h-full min-w-0 flex-col rounded-lg border bg-card text-card-foreground has-[[data-markdown-input]:focus-visible]:ring-2 has-[[data-markdown-input]:focus-visible]:ring-ring/50"
    >
      <div className="sticky top-15 z-10 flex items-center justify-between gap-2 rounded-t-lg border-b bg-card px-4 py-2.5 sm:flex-wrap sm:px-5 sm:py-3 md:top-14">
        <div className="flex min-w-0 flex-col gap-0.5 max-sm:flex-1 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
          <p className="font-semibold break-words">
            {label}
            {required ? " *" : ""}
          </p>
          <span
            className="text-xs break-words text-muted-foreground tabular-nums sm:border-l sm:pl-3"
            data-markdown-character-count
          >
            {labels.characters(countCharacters(value))}
          </span>
        </div>
        <div
          role="group"
          aria-label={labels.editorMode}
          className="ml-auto flex shrink-0 items-center gap-1 sm:rounded-md sm:bg-muted sm:p-1"
        >
          <Button
            type="button"
            size="sm"
            className="max-sm:size-11 max-sm:p-0 max-md:h-11 pointer-coarse:h-11"
            variant={mode === "visual" ? "default" : "ghost"}
            aria-label={labels.visual}
            title={labels.visual}
            aria-pressed={mode === "visual"}
            onClick={selectVisual}
          >
            <Eye aria-hidden="true" />
            <span className="hidden min-w-0 truncate sm:inline">{labels.visual}</span>
          </Button>
          <Button
            type="button"
            size="sm"
            className="max-sm:size-11 max-sm:p-0 max-md:h-11 pointer-coarse:h-11"
            variant={mode === "markdown" ? "default" : "ghost"}
            aria-label={labels.markdown}
            title={labels.markdown}
            aria-pressed={mode === "markdown"}
            onClick={() => {
              setBlocked(false);
              setMode("markdown");
            }}
          >
            <CodeXml aria-hidden="true" />
            <span className="hidden min-w-0 truncate sm:inline">{labels.markdown}</span>
          </Button>
        </div>
      </div>
      {blocked && (
        <p role="status" className="border-b px-4 py-2 text-sm text-muted-foreground">
          {labels.cannotConvert}
        </p>
      )}
      {mode === "visual" ? (
        <VisualDocument value={value} label={label} onChange={onChange} />
      ) : (
        <Textarea
          data-markdown-input
          aria-label={label}
          value={value}
          placeholder={labels.markdownPlaceholder}
          aria-required={required}
          onChange={(event) => onChange(event.target.value)}
          className="min-h-40 flex-1 resize-none rounded-none rounded-b-lg border-0 bg-transparent p-4 font-mono text-base leading-6 shadow-none focus-visible:ring-0 sm:p-5 md:text-base dark:bg-transparent"
        />
      )}
    </div>
  );
}
