import { $isCodeHighlightNode, CodeNode } from "@lexical/code";
import { CodeShikiExtension, loadCodeTheme, ShikiTokenizer, type Tokenizer } from "@lexical/code-shiki";
import { mergeRegister, type LexicalEditor } from "lexical";
import { bundledLanguagesInfo } from "shiki/langs";

// Lexical writes the colors of one Shiki theme into each token, which cannot follow the light or
// dark appearance. Replace every color of this theme with the shared syntax color of its role.
const shikiTheme = "github-light";

const syntaxColors: Readonly<Record<string, string>> = {
  "#6a737d": "var(--x-syntax-comment)",
  "#d73a49": "var(--x-syntax-keyword)",
  "#6f42c1": "var(--x-syntax-function)",
  "#005cc5": "var(--x-syntax-number)",
  "#e36209": "var(--x-syntax-number)",
  "#032f62": "var(--x-syntax-string)",
  "#22863a": "var(--x-syntax-string)",
  "#b31d28": "var(--destructive)",
};

// Shiki stops after this many milliseconds on a line and gives the rest of it a single color.
// Lexical has no option to change the limit.
const lineTimeLimit = 500;

const compiledLanguages = new Set<string | undefined>();

// The first use of a language also compiles its grammar, which can reach the limit on a slow
// device. Compiled parts are kept, so tokenize again until a run is fast enough to be complete.
function $tokenizeCompletely(code: CodeNode, language?: string) {
  for (let attempt = 1; ; attempt++) {
    const start = Date.now();
    const tokens = ShikiTokenizer.$tokenize.call(tokenizer, code, language);
    if (compiledLanguages.has(language) || Date.now() - start < lineTimeLimit || attempt === 5) {
      compiledLanguages.add(language);

      return tokens;
    }
  }
}

const tokenizer: Tokenizer = {
  // Without a default language, a fence without one stays plain and keeps its Markdown source.
  // oxlint-disable-next-line unicorn/no-null
  defaultLanguage: null,
  defaultTheme: shikiTheme,
  $tokenize(code, language) {
    const tokens = $tokenizeCompletely(code, language);
    for (const token of tokens) {
      if ($isCodeHighlightNode(token)) {
        const color = /#[\da-f]{6}/i.exec(token.getStyle())?.[0].toLowerCase();
        token.setStyle(color && syntaxColors[color] ? "color: " + syntaxColors[color] : "");
      }
    }
    // Shiki also sets the background and text color of its theme on the block.
    code.setStyle("");

    return tokens;
  },
};

// Safari 17 finds no match in the middle of a line for a pattern that starts with an optional
// "^" group, such as "(^[ \t]+)?//", so a comment after code lost its color. "(^[ \t]+|)//"
// matches the same text everywhere. Lexical takes its grammars from this list. Remove this once
// the minimum Safari version is above 17.
for (const language of bundledLanguagesInfo) {
  const load = language.import;

  language.import = async () => {
    const { default: grammars } = await load();
    const source = JSON.stringify(grammars).replaceAll(/(?<!\\)(\((?:\?:)?\^[^()|]*)\)\?/g, "$1|)");

    return { default: JSON.parse(source) as typeof grammars };
  };
}

// The header first shows the language as written, such as "ts". Show its full name instead, unless
// Shiki does not know the language.
function registerLanguageNames(editor: LexicalEditor) {
  return editor.registerMutationListener(
    CodeNode,
    (mutations) => {
      for (const key of mutations.keys()) {
        const block = editor.getElementByKey(key);
        const label = block?.querySelector("[data-code-language]");
        const written = block?.querySelector("code")?.dataset["language"];
        const language = bundledLanguagesInfo.find(({ id, aliases }) => id === written || aliases?.includes(written!));
        if (label && language) {
          label.textContent = language.name;
        }
      }
    },
    { skipInitialization: false },
  );
}

/**
 * Loads the theme that registerCodeColors needs. Otherwise Lexical requests it on every change to a
 * code block and leaves a failed request unhandled.
 */
export async function loadCodeColors() {
  await loadCodeTheme(shikiTheme);
}

/** Colors and names the code blocks of an editor, and returns a function that stops it. */
export function registerCodeColors(editor: LexicalEditor) {
  const { build, register } = CodeShikiExtension;
  const config = { disabled: false, tokenizer };
  const output = build!(editor, config, {} as never);

  // registerCodeHighlighting would also make Tab indent code, but Tab must move the focus out of a
  // code block for keyboard users.
  return mergeRegister(register!(editor, config, { getOutput: () => output } as never), registerLanguageNames(editor));
}
