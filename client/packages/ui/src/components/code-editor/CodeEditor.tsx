"use client";

import type { CompletionSource } from "@codemirror/autocomplete";
import type { Diagnostic } from "@codemirror/lint";
import type { Compartment, Range, Text } from "@codemirror/state";
import type { Decoration, EditorView, Tooltip, ViewUpdate } from "@codemirror/view";
import { lazy, Suspense, useEffectEvent, useLayoutEffect, useRef } from "react";
import { useUiLabels } from "../../labels/UiLabels";

type HighlightToken = { value: string; className?: string };
type Completion = {
  label: string;
  detail: string;
  insertText: string;
  start: number;
  end: number;
  /** Groups candidates under a heading; groups keep the order of their first candidate. */
  section?: string | undefined;
  /** Where the caret goes inside the inserted text; its end by default. */
  caret?: number | undefined;
  isCurrent?: () => boolean;
};

/** Muted text shown after a position, such as the name behind an identifier. It is not part of the value. */
type Hint = { at: number; text: string };

type CodeEditorProperties = {
  value: string;
  cursor: number;
  labelledBy: string;
  describedBy: string;
  invalid?: boolean;
  maxLength: number;
  placeholder?: string | undefined;
  highlight: (source: string) => readonly HighlightToken[];
  diagnostics?: readonly Diagnostic[];
  hints?: readonly Hint[];
  /**
   * A document of several lines: numbered lines, paired brackets and quotes, a preselected candidate, and a
   * taller surface.
   */
  multiline?: boolean;
  completionScope?: object | undefined;
  complete: (source: string, cursor: number, signal: AbortSignal) => Promise<readonly Completion[]>;
  onChange: (source: string, cursor: number) => void;
};

async function loadCodeMirror() {
  const [state, view, autocomplete, commands, language, lint] = await Promise.all([
    import("@codemirror/state"),
    import("@codemirror/view"),
    import("@codemirror/autocomplete"),
    import("@codemirror/commands"),
    import("@codemirror/language"),
    import("@codemirror/lint"),
  ]);

  return {
    state,
    view,
    autocomplete,
    commands,
    language,
    lint,
    externalUpdate: state.Annotation.define<boolean>(),
    tappedDiagnostic: state.StateEffect.define<Tooltip | false>(),
    shownHints: state.StateEffect.define<readonly Hint[]>(),
  };
}

type CodeMirrorRuntime = Awaited<ReturnType<typeof loadCodeMirror>>;

// CodeMirror requires null, rather than undefined, for an absent CompletionResult.
// eslint-disable-next-line unicorn/no-null -- Third-party CompletionSource contract.
const noCompletion = null;

function syntaxDecorations(runtime: CodeMirrorRuntime, document_: Text, highlight: CodeEditorProperties["highlight"]) {
  const { Decoration } = runtime.view;
  const source = document_.toString();
  const tokens = highlight(source);
  if (tokens.map((token) => token.value).join("") !== source) {
    return Decoration.none;
  }

  const marks: Range<Decoration>[] = [];
  let offset = 0;
  for (const token of tokens) {
    const end = offset + token.value.length;
    if (token.className && end > offset) {
      marks.push(Decoration.mark({ class: "x-syntax-" + token.className }).range(offset, end));
    }
    offset = end;
  }

  return Decoration.set(marks);
}

function syntaxHighlighting(runtime: CodeMirrorRuntime, highlight: CodeEditorProperties["highlight"]) {
  return runtime.view.ViewPlugin.fromClass(
    class {
      decorations;

      constructor(view: EditorView) {
        this.decorations = syntaxDecorations(runtime, view.state.doc, highlight);
      }

      update(update: ViewUpdate) {
        if (update.docChanged) {
          this.decorations = syntaxDecorations(runtime, update.state.doc, highlight);
        }
      }
    },
    { decorations: (plugin) => plugin.decorations },
  );
}

/** Indents by the brackets around a new line, for documents without a grammar. */
function bracketIndentation({ language }: CodeMirrorRuntime) {
  return language.indentService.of((context, position) => {
    // The context reports an empty line when a break splits a pair of brackets, so read the document.
    const { doc } = context.state;
    const line = doc.lineAt(position);

    const before =
      position === line.from && line.number > 1
        ? doc.line(line.number - 1).text
        : line.text.slice(0, position - line.from);

    const base = context.countColumn(before, before.search(/\S|$/));

    if (/[{[(]\s*$/.test(before)) {
      return base + context.unit;
    }

    return /^\s*[}\])]/.test(context.textAfterPos(position)) ? Math.max(base - context.unit, 0) : base;
  });
}

function hintDecorations(runtime: CodeMirrorRuntime) {
  const { Decoration, EditorView, WidgetType } = runtime.view;

  class HintWidget extends WidgetType {
    constructor(readonly text: string) {
      super();
    }

    override eq(other: HintWidget) {
      return other.text === this.text;
    }

    toDOM() {
      const element = document.createElement("span");
      element.className = "x-code-hint";
      element.textContent = this.text;

      return element;
    }
  }

  return runtime.state.StateField.define({
    create: () => Decoration.none,
    update(hints, transaction) {
      const shown = transaction.effects.find((effect) => effect.is(runtime.shownHints));
      if (!shown) {
        // A DecorationSet maps through changes; it is not an array.
        // eslint-disable-next-line unicorn/no-array-callback-reference
        return hints.map(transaction.changes);
      }

      const length = transaction.newDoc.length;

      return Decoration.set(
        (shown.value as readonly Hint[])
          .filter(({ at }) => at <= length)
          .map(({ at, text }) => Decoration.widget({ widget: new HintWidget(text), side: 1 }).range(at)),
        true,
      );
    },
    provide: (field) => EditorView.decorations.from(field),
  });
}

function completionSource(
  runtime: CodeMirrorRuntime,
  complete: CodeEditorProperties["complete"],
  maxLength: number,
): CompletionSource {
  return async (context) => {
    const source = context.state.doc.toString();
    const cursor = context.pos;

    if (!context.state.selection.main.empty || context.view?.composing) {
      return noCompletion;
    }

    const controller = new AbortController();

    context.addEventListener(
      "abort",
      () => {
        controller.abort();
      },
      { onDocChange: true },
    );

    // Cancel the request when CodeMirror discards this completion context.
    const candidates = await complete(source, cursor, controller.signal).catch(() => []);
    if (
      controller.signal.aborted ||
      context.aborted ||
      context.view?.composing ||
      context.view?.hasFocus === false ||
      (context.view &&
        (context.view.state.doc !== context.state.doc ||
          context.view.state.selection.main.head !== cursor ||
          !context.view.state.selection.main.empty))
    ) {
      return noCompletion;
    }

    const options = candidates.filter(
      (candidate) =>
        candidate.isCurrent?.() !== false &&
        candidate.start >= 0 &&
        candidate.start <= cursor &&
        cursor <= candidate.end &&
        candidate.end <= source.length &&
        source.length - (candidate.end - candidate.start) + candidate.insertText.length <= maxLength,
    );

    if (options.length === 0) {
      return noCompletion;
    }

    const sections = [...new Set(options.flatMap(({ section }) => section ?? []))];

    return {
      from: Math.min(...options.map((candidate) => candidate.start)),
      to: Math.max(...options.map((candidate) => candidate.end)),
      filter: false,
      options: options.map((candidate) => ({
        label: candidate.label,
        detail: candidate.detail,
        ...(candidate.section !== undefined && {
          section: { name: candidate.section, rank: sections.indexOf(candidate.section) },
        }),
        apply(view, completion) {
          // A response can outlive its authorization or document; check both at selection time.
          if (
            candidate.isCurrent?.() === false ||
            view.state.doc.toString() !== source ||
            view.state.selection.main.head !== cursor ||
            !view.state.selection.main.empty ||
            view.composing
          ) {
            return;
          }

          view.dispatch({
            changes: { from: candidate.start, to: candidate.end, insert: candidate.insertText },
            selection: { anchor: candidate.start + (candidate.caret ?? candidate.insertText.length) },
            annotations: runtime.autocomplete.pickedCompletion.of(completion),
            userEvent: "input.complete",
            scrollIntoView: true,
          });
        },
      })),
    };
  };
}

/** Native lint hover is available for mouse users; touch opens an anchored CodeMirror tooltip. */
function touchDiagnostics(runtime: CodeMirrorRuntime) {
  const { tappedDiagnostic } = runtime;

  const field = runtime.state.StateField.define<Tooltip | false>({
    create: () => false,
    update(value, transaction) {
      if (transaction.docChanged) {
        return false;
      }

      for (const effect of transaction.effects) {
        if (effect.is(tappedDiagnostic)) {
          return effect.value;
        }
      }

      return value;
    },
    provide: (state) =>
      runtime.view.showTooltip.computeN([state], (editorState) => {
        const tooltip = editorState.field(state);

        return tooltip ? [tooltip] : [];
      }),
  });

  function dismiss(view: EditorView) {
    if (!view.state.field(field)) {
      return false;
    }

    view.dispatch({ effects: tappedDiagnostic.of(false) });

    return true;
  }

  return [
    field,
    runtime.state.Prec.highest(runtime.view.keymap.of([{ key: "Escape", run: dismiss, stopPropagation: true }])),
    runtime.view.EditorView.domEventHandlers({
      pointerup(event, view) {
        if (event.pointerType !== "touch" && event.pointerType !== "pen") {
          return;
        }

        const position = view.posAtCoords({ x: event.clientX, y: event.clientY });
        if (
          position === null ||
          !(event.target instanceof Element) ||
          !event.target.closest(".cm-lintRange-error, .cm-lintPoint-error")
        ) {
          dismiss(view);

          return;
        }

        const messages: string[] = [];

        runtime.lint.forEachDiagnostic(view.state, (diagnostic, from, to) => {
          if (from <= position && position <= to && diagnostic.severity === "error") {
            messages.push(diagnostic.message);
          }
        });

        if (messages.length === 0) {
          dismiss(view);

          return;
        }

        runtime.autocomplete.closeCompletion(view);

        view.dispatch({
          effects: tappedDiagnostic.of({
            pos: position,
            above: true,
            create() {
              const dom = document.createElement("div");
              dom.className = "cm-tooltip-lint";
              dom.setAttribute("role", "tooltip");

              for (const message of messages) {
                const item = document.createElement("div");
                item.className = "cm-diagnostic cm-diagnostic-error";
                item.textContent = message;
                dom.append(item);
              }

              return { dom };
            },
          }),
        });
      },
      blur(_event, view) {
        dismiss(view);
      },
    }),
  ];
}

function attributes(runtime: CodeMirrorRuntime, labelledBy: string, describedBy: string, invalid: boolean) {
  return runtime.view.EditorView.contentAttributes.of({
    "aria-labelledby": labelledBy,
    "aria-describedby": describedBy,
    "aria-invalid": String(invalid),
    spellcheck: "false",
    autocapitalize: "off",
    autocorrect: "off",
  });
}

function CodeEditorSurface({
  runtime,
  value,
  cursor,
  labelledBy,
  describedBy,
  invalid = false,
  maxLength,
  placeholder,
  highlight,
  diagnostics,
  hints,
  multiline = false,
  completionScope,
  complete,
  onChange,
}: CodeEditorProperties & { runtime: CodeMirrorRuntime }) {
  const parent = useRef<HTMLDivElement>(null);
  const editor = useRef<{ view: EditorView; accessibility: Compartment } | undefined>(undefined);
  const previousCompletionScope = useRef(completionScope);

  // The editor outlives renders, so it reaches the latest of these without being created again.
  const current = useEffectEvent(() => ({ value, cursor, invalid }));
  const completeLatest = useEffectEvent((...request: Parameters<typeof complete>) => complete(...request));
  const reportChange = useEffectEvent((...change: Parameters<typeof onChange>) => onChange(...change));

  useLayoutEffect(() => {
    if (!parent.current) {
      return;
    }

    const { Compartment, EditorState, Prec } = runtime.state;
    const { EditorView, keymap, placeholder: editorPlaceholder } = runtime.view;

    const {
      acceptCompletion,
      autocompletion,
      closeBrackets,
      closeBracketsKeymap,
      completionKeymap,
      startCompletion,
      closeCompletion,
    } = runtime.autocomplete;

    const { defaultKeymap, history, historyKeymap } = runtime.commands;
    const initial = current();
    const accessibility = new Compartment();

    const view = new EditorView({
      parent: parent.current,
      state: EditorState.create({
        doc: initial.value,
        selection: { anchor: Math.min(initial.cursor, initial.value.length) },
        extensions: [
          accessibility.of(attributes(runtime, labelledBy, describedBy, initial.invalid)),
          EditorView.lineWrapping,
          EditorState.lineSeparator.of("\n"),
          EditorState.changeFilter.of((transaction) => transaction.newDoc.length <= maxLength),
          history(),
          // Escape belongs to the innermost active popup; only an unhandled Escape reaches Filter.
          Prec.highest(keymap.of([{ key: "Escape", run: closeCompletion, stopPropagation: true }])),
          ...(multiline
            ? [
                runtime.view.lineNumbers(),
                closeBrackets(),
                bracketIndentation(runtime),
                keymap.of([...closeBracketsKeymap, { key: "Tab", run: acceptCompletion }]),
              ]
            : []),
          keymap.of([...completionKeymap, ...defaultKeymap, ...historyKeymap]),
          editorPlaceholder(placeholder ?? ""),
          syntaxHighlighting(runtime, highlight),
          touchDiagnostics(runtime),
          hintDecorations(runtime),
          autocompletion({
            override: [
              completionSource(runtime, (source, cursor, signal) => completeLatest(source, cursor, signal), maxLength),
            ],
            activateOnTyping: true,
            activateOnTypingDelay: 150,
            interactionDelay: 0,
            activateOnCompletion: () => true,
            // Enter means a new line in a document, so a candidate must be visibly chosen before Enter takes it.
            selectOnOpen: multiline,
            maxRenderedOptions: multiline ? 50 : 8,
            icons: false,
          }),
          EditorView.domEventHandlers({
            focus(_event, focusedView) {
              if (!focusedView.composing && focusedView.state.selection.main.empty) {
                startCompletion(focusedView);
              }
            },
          }),
          EditorView.updateListener.of((update) => {
            if (
              (!update.docChanged && !update.selectionSet) ||
              update.transactions.some((transaction) => transaction.annotation(runtime.externalUpdate))
            ) {
              return;
            }

            const selection = update.state.selection.main;
            reportChange(update.state.doc.toString(), selection.head);
            // A caret move also changes the server completion context, without editing text.
            if (!update.docChanged && update.selectionSet && !selection.eq(update.startState.selection.main)) {
              queueMicrotask(() => {
                if (!update.view.hasFocus || update.view.state !== update.state || update.view.composing) {
                  return;
                }

                if (selection.empty) {
                  startCompletion(update.view);
                } else {
                  closeCompletion(update.view);
                }
              });
            }
          }),
        ],
      }),
    });

    editor.current = { view, accessibility };

    return () => {
      editor.current = undefined;
      view.destroy();
    };
  }, [runtime, labelledBy, describedBy, maxLength, placeholder, highlight, multiline]);

  useLayoutEffect(() => {
    const view = editor.current?.view;
    if (view && view.state.doc.toString() !== value) {
      view.dispatch({
        changes: { from: 0, to: view.state.doc.length, insert: value },
        selection: { anchor: Math.min(cursor, value.length) },
        annotations: [runtime.externalUpdate.of(true), runtime.state.Transaction.addToHistory.of(false)],
      });

      runtime.autocomplete.closeCompletion(view);
    }
  }, [runtime, value, cursor]);

  useLayoutEffect(() => {
    const instance = editor.current;
    if (instance) {
      instance.view.dispatch({
        effects: instance.accessibility.reconfigure(attributes(runtime, labelledBy, describedBy, invalid)),
      });
    }
  }, [runtime, labelledBy, describedBy, invalid]);

  useLayoutEffect(() => {
    const previous = previousCompletionScope.current;
    previousCompletionScope.current = completionScope;

    const view = editor.current?.view;
    if (view && previous !== undefined && previous !== completionScope) {
      runtime.autocomplete.closeCompletion(view);
    }
  }, [runtime, completionScope]);

  useLayoutEffect(() => {
    const view = editor.current?.view;
    if (view && view.state.doc.toString() === value) {
      view.dispatch({ effects: runtime.tappedDiagnostic.of(false) });
      view.dispatch(runtime.lint.setDiagnostics(view.state, diagnostics ?? []));
    }
  }, [runtime, value, diagnostics]);

  useLayoutEffect(() => {
    const view = editor.current?.view;
    if (view && view.state.doc.toString() === value) {
      view.dispatch({ effects: runtime.shownHints.of(hints ?? []) });
    }
  }, [runtime, value, hints]);

  return (
    <div
      ref={parent}
      data-slot="code-editor"
      data-multiline={multiline || undefined}
      className="x-code-editor min-w-0 rounded-md"
    />
  );
}

const LazyCodeEditor = lazy(async () => {
  const runtime = await loadCodeMirror();

  return {
    default: function LoadedCodeEditor(properties: CodeEditorProperties) {
      return <CodeEditorSurface {...properties} runtime={runtime} />;
    },
  };
});

/** A controlled, on-demand code surface with host-owned completion and lexical semantics. */
export function CodeEditor(properties: CodeEditorProperties) {
  const labels = useUiLabels().codeEditor;

  return (
    <Suspense
      fallback={
        <div role="status" className="min-h-24 rounded-md border p-2 text-sm text-muted-foreground">
          {labels.loading}
        </div>
      }
    >
      <LazyCodeEditor {...properties} />
    </Suspense>
  );
}
