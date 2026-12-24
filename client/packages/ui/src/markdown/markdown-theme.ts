import type { EditorThemeClasses } from "lexical";

export const markdownDocumentClassName = "min-w-0 space-y-4 overflow-x-auto text-base leading-6 break-words";

const taskItem = "relative list-none ps-7";
const marker = "before:absolute before:start-0 before:top-0.5 before:size-5 before:rounded-sm";

const checkedMarker =
  marker + " before:bg-primary before:text-center before:leading-5 before:text-primary-foreground before:content-['✓']";

const uncheckedMarker = marker + " before:border before:border-foreground before:content-['']";
const editableMarker = "in-[[contenteditable=true]]:before:cursor-pointer";

// Visual mode and the read-only view render the same Lexical nodes with this
// theme, so a style changed here changes in both.
export const markdownTheme = {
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
  quote: "space-y-4 border-l-4 border-border pl-4 text-muted-foreground",
  hr: "border-border",
  link: "text-primary underline",
  list: {
    ul: "list-inside list-disc space-y-1",
    ol: "list-inside list-decimal space-y-1",
    checklist: "list-none",
    listitemChecked: [taskItem, checkedMarker, editableMarker].join(" "),
    listitemUnchecked: [taskItem, uncheckedMarker, editableMarker].join(" "),
    nested: { listitem: "list-none pl-6" },
  },
  text: {
    bold: "font-semibold",
    italic: "italic",
    strikethrough: "line-through",
    superscript: "text-xs",
    code: "rounded bg-muted px-1.5 font-mono text-sm",
  },
  // The box of the block and its header are in markdown-code.ts.
  code: "x-code-block block overflow-x-auto px-3 pt-1 pb-3 font-mono text-sm whitespace-pre",
  // The line prefixes of a `diff-<language>` block. Shiki colors all other tokens.
  codeHighlight: { inserted: "text-x-success", deleted: "text-destructive" },
} satisfies EditorThemeClasses;
