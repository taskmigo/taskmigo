import { $isCodeNode, CodeNode } from "@lexical/code";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { $getNodeByKey } from "lexical";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { CopyButton } from "../components/button";
import { useUiLabels } from "../labels/UiLabels";
import { codeHeader } from "./markdown-code";

/** Puts a copy button in the header of every code block of the editor. */
export function MarkdownCodeControls() {
  const [editor] = useLexicalComposerContext();
  const { copyCode } = useUiLabels().markdown;
  const [headers, setHeaders] = useState<ReadonlyMap<string, Element>>(new Map());

  useEffect(
    () =>
      editor.registerMutationListener(
        CodeNode,
        (mutations) =>
          setHeaders((current) => {
            const next = new Map(current);
            for (const [key, status] of mutations) {
              const header = status === "destroyed" ? undefined : codeHeader(editor.getElementByKey(key));
              if (header) {
                next.set(key, header);
              } else {
                next.delete(key);
              }
            }

            return next;
          }),
        { skipInitialization: false },
      ),
    [editor],
  );

  function read(key: string) {
    return editor.read(() => {
      const code = $getNodeByKey(key);

      return $isCodeNode(code) ? code.getTextContent() : "";
    });
  }

  return [...headers].map(([key, header]) =>
    createPortal(<CopyButton text={() => read(key)} label={copyCode} />, header, key),
  );
}
