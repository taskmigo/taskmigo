import { CodeExtension, CodeNode } from "@lexical/code";
import { domOverride, DOMRenderExtension } from "@lexical/html";
import { configExtension, defineExtension, setDOMUnmanaged } from "lexical";

/** The row above the code of a block, where the copy button goes. */
export function codeHeader(block: HTMLElement | null) {
  return block?.querySelector(":scope > [data-code-header]") ?? undefined;
}

// Lexical renders a code block as one scrolling element. Put it in a box, below a header that shows
// the language and does not scroll. The header is not part of the document.
const codeBox = domOverride([CodeNode], {
  $createDOM(node, $next) {
    const box = document.createElement("div");
    box.className = "max-w-full overflow-hidden rounded-lg border bg-muted";

    const header = document.createElement("div");

    header.className =
      "flex min-h-8 items-center justify-between gap-2 ps-3 pe-1 pt-1 font-mono text-xs text-muted-foreground select-none";

    header.contentEditable = "false";
    header.dataset["codeHeader"] = "";
    setDOMUnmanaged(header);
    // Keys pressed on the copy button must not edit the text. Lexical handles keys itself, and Safari
    // types at the caret even when the button has the focus.
    header.addEventListener("keydown", (event) => event.stopPropagation());
    header.addEventListener("focusin", () => getSelection()?.removeAllRanges());

    const language = document.createElement("span");
    language.className = "min-w-0 truncate";
    language.dataset["codeLanguage"] = "";
    language.textContent = node.getLanguage() ?? "";
    header.append(language);
    box.append(header, $next());

    return box;
  },
  $getDOMSlot: (_, box, $next) => $next().withElement(box.querySelector<HTMLElement>(":scope > code")!),
  // Lexical would write a changed language to the box. Create the block again instead.
  $updateDOM: (node, previous, _, $next) => node.getLanguage() !== previous.getLanguage() || $next(),
});

/**
 * Syntax highlighting for code blocks, shared by Visual mode and the read-only view. The
 * highlighter loads when a document first shows a code block.
 */
export const markdownCodeExtension = defineExtension({
  name: "taskmigo/markdown-code",
  dependencies: [CodeExtension, configExtension(DOMRenderExtension, { overrides: [codeBox] })],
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
