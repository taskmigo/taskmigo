"use client";

import { ListItemNode } from "@lexical/list";
import { ContentEditable } from "@lexical/react/LexicalContentEditable";
import { LexicalExtensionComposer } from "@lexical/react/LexicalExtensionComposer";
import { setScrollableTablesActive } from "@lexical/table";
import { defineExtension, mergeRegister, setDOMUnmanaged, type LexicalEditor } from "lexical";
import { useMemo } from "react";
import { useUiLabels } from "../labels/UiLabels";
import { MarkdownCodeControls } from "./MarkdownCodeControls";
import { markdownCodeExtension } from "./markdown-code";
import { $readMarkdown, markdownReaderNodes } from "./markdown-reader";
import { registerTableHeaders } from "./markdown-table";
import { markdownDocumentClassName, markdownTheme } from "./markdown-theme";

// A new element here would rebuild the Lexical editor on every render.
const content = <ContentEditable data-markdown-document className={markdownDocumentClassName} />;

// #628: Lexical makes the whole task item a checkbox, which hides links in it from assistive
// technology and breaks the list. A reader gets a list item with its own named checkbox.
function registerTaskStates(editor: LexicalEditor, completed: string, notCompleted: string) {
  return editor.registerMutationListener(
    ListItemNode,
    (mutations) => {
      for (const key of mutations.keys()) {
        const item = editor.getElementByKey(key);
        if (item?.getAttribute("role") !== "checkbox") {
          continue;
        }
        const state = document.createElement("input");
        state.type = "checkbox";
        state.className = "sr-only";
        state.disabled = true;
        state.defaultChecked = item.getAttribute("aria-checked") === "true";
        state.setAttribute("aria-label", state.defaultChecked ? completed : notCompleted);
        setDOMUnmanaged(state);
        item.prepend(state);
        for (const name of ["role", "aria-checked", "tabindex"]) {
          item.removeAttribute(name);
        }
      }
    },
    { skipInitialization: false },
  );
}

/** Shows Markdown in a read-only Lexical editor with the nodes and theme of Visual mode. */
export function MarkdownContent({ value }: { value: string }) {
  const { taskCompleted, taskNotCompleted } = useUiLabels().markdown;

  const extension = useMemo(
    () =>
      defineExtension({
        name: "taskmigo/markdown-content",
        dependencies: [markdownCodeExtension],
        namespace: "TaskmigoMarkdownContent",
        nodes: () => markdownReaderNodes,
        theme: markdownTheme,
        editable: false,
        $initialEditorState: () => $readMarkdown(value),
        register: (editor) => {
          setScrollableTablesActive(editor, true);

          return mergeRegister(
            registerTaskStates(editor, taskCompleted, taskNotCompleted),
            registerTableHeaders(editor),
          );
        },
      }),
    [value, taskCompleted, taskNotCompleted],
  );

  return (
    <LexicalExtensionComposer extension={extension} contentEditable={content}>
      <MarkdownCodeControls />
    </LexicalExtensionComposer>
  );
}
