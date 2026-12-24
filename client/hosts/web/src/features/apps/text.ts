import type { AppPage } from "@taskmigo/protocol";
import { createTranslator, type Locale } from "next-intl";

export type AppMessages = AppPage["messages"];

const translation = /^\$t\(([A-Za-z][\w.]*)\)$/;

/**
 * Turns a text of an app into what the user reads. `$t(key)` is a translation, `$$` writes a dollar sign, and
 * everything else is shown as written.
 */
export function resolveText(text: string, messages: AppMessages, locale: Locale): string {
  if (!text.startsWith("$")) {
    return text;
  }
  if (text.startsWith("$$")) {
    return text.slice(1);
  }
  const key = translation.exec(text)?.[1];
  if (key === undefined) {
    throw new TypeError(`Unknown reference in an app text: ${text}`);
  }

  const translate = createTranslator({
    locale,
    messages: messages as Record<string, string>,
    onError: (error) => {
      throw error;
    },
  });

  return translate(key);
}
