import { CodeExtension, CodeNode } from "@lexical/code";
import { defineExtension } from "lexical";

/**
 * Syntax highlighting for code blocks, shared by Visual mode and the read-only view. The
 * highlighter loads when a document first shows a code block.
 */
export const markdownCodeExtension = defineExtension({
  name: "taskmigo/markdown-code",
  dependencies: [CodeExtension],
  register: (editor) => {
    let state: "idle" | "loading" | "ready" | "disposed" = "idle";
    let stopColors: (() => void) | undefined;

    async function loadColors() {
      state = "loading";
      try {
        const { loadCodeColors, registerCodeColors } = await import("./markdown-highlight");
        await loadCodeColors();
        if (state === "loading") {
          stopColors = registerCodeColors(editor);
          state = "ready";
        }
      } catch {
        // Code stays readable without colors. The next change to a code block tries again.
        if (state === "loading") {
          state = "idle";
        }
      }
    }

    const stopListening = editor.registerMutationListener(
      CodeNode,
      () => {
        if (state === "idle") {
          void loadColors();
        }
      },
      { skipInitialization: false },
    );

    return () => {
      state = "disposed";
      stopListening();
      stopColors?.();
    };
  },
});
