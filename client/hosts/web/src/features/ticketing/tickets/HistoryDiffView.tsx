"use client";

import type { Extension } from "@codemirror/state";
import { useEffect, useRef } from "react";

const themeSpec = {
  "&": { backgroundColor: "transparent", color: "inherit", fontSize: "0.875rem" },
  ".cm-scroller": { fontFamily: "var(--font-mono, ui-monospace, monospace)", lineHeight: "1.5rem" },
  ".cm-content": { padding: "0" },
  ".cm-gutters": { backgroundColor: "transparent", border: "none", color: "var(--muted-foreground)" },
  ".cm-line.cm-changedLine": { backgroundColor: "color-mix(in srgb, #059669 22%, transparent)" },
  ".cm-deletedChunk": { backgroundColor: "color-mix(in srgb, #ef4444 15%, transparent)", padding: "0" },
  ".cm-line, .cm-deletedLine": { position: "relative", paddingLeft: "2rem", paddingRight: "0.5rem", border: "none" },
  ".cm-changedLine::before, .cm-deletedLine::before": {
    position: "absolute",
    left: "0.75rem",
    width: "1rem",
    textAlign: "center",
    userSelect: "none",
  },
  ".cm-changedLine::before": { content: '"+"' },
  ".cm-deletedLine::before": { content: '"\u2212"' },
  ".cm-deletedChunk .cm-deletedLine, .cm-deletedLine": {
    backgroundColor: "color-mix(in srgb, #ef4444 15%, transparent)",
  },
  ".cm-line .cm-changedText": { background: "color-mix(in srgb, #059669 45%, transparent)" },
  ".cm-deletedChunk .cm-deletedText": { backgroundColor: "color-mix(in srgb, #ef4444 35%, transparent)" },
  ".cm-collapsedLines": {
    background: "color-mix(in srgb, var(--muted) 60%, transparent)",
    color: "var(--muted-foreground)",
    fontFamily: "inherit",
    padding: "0.25rem 0.75rem",
    cursor: "pointer",
  },
  ".cm-collapsedLines:before, .cm-collapsedLines:after": { content: "none" },
  "&.cm-focused": { outline: "2px solid var(--ring)" },
  ".cm-highlightSpace:before": { color: "var(--muted-foreground)" },
};

/** Read-only unified diff of two texts; unchanged runs fold and expand on demand. */
export function HistoryDiffView({
  before,
  after,
  label,
  unchangedLines,
  showWhitespace,
}: {
  before: string;
  after: string;
  label: string;
  /** Collapsed-run text containing a `$` placeholder for the number of lines. */
  unchangedLines: string;
  showWhitespace: boolean;
}) {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let disposed = false;
    let destroy: (() => void) | undefined;

    // CodeMirror is only needed once a long change is opened, so it loads on demand.
    void (async () => {
      const [{ unifiedMergeView }, { EditorState }, { EditorView, highlightTrailingWhitespace, highlightWhitespace }] =
        await Promise.all([import("@codemirror/merge"), import("@codemirror/state"), import("@codemirror/view")]);

      if (disposed || !host.current) {
        return;
      }

      const whitespace: Extension[] = showWhitespace ? [highlightWhitespace(), highlightTrailingWhitespace()] : [];

      const view = new EditorView({
        parent: host.current,
        state: EditorState.create({
          doc: after,
          extensions: [
            EditorState.readOnly.of(true),
            EditorView.editable.of(false),
            EditorView.lineWrapping,
            EditorView.contentAttributes.of({ "aria-label": label, tabindex: "0" }),
            EditorState.phrases.of({ "$ unchanged lines": unchangedLines, "$ more lines": unchangedLines }),
            unifiedMergeView({
              original: before,
              mergeControls: false,
              gutter: false,
              highlightChanges: true,
              collapseUnchanged: { margin: 3, minSize: 3 },
            }),
            ...whitespace,
            EditorView.theme(themeSpec),
          ],
        }),
      });

      destroy = () => view.destroy();
    })();

    return () => {
      disposed = true;
      destroy?.();
    };
  }, [before, after, label, unchangedLines, showWhitespace]);

  return <div ref={host} className="max-w-full overflow-hidden rounded-md border bg-card" />;
}
