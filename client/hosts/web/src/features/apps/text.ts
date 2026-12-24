import type { AppPage } from "@taskmigo/protocol";
import { createTranslator, type Locale } from "next-intl";

export type AppMessages = AppPage["messages"];

/** Fills the `{name}` parts of a text with fields of a record. */
export type Template = (values: Readonly<Record<string, unknown>>) => string;

const translation = /^\$t\(([A-Za-z][\w.]*)\)$/;

/**
 * Prepares a text of an app. `$t(key)` is a translation, `$$` writes a dollar sign, and everything else is shown as
 * written. A key that does not exist is refused here, before any record is known.
 */
export function textTemplate(text: string, messages: AppMessages, locale: Locale): Template {
  if (!text.startsWith("$")) {
    return () => text;
  }
  if (text.startsWith("$$")) {
    return () => text.slice(1);
  }
  const key = translation.exec(text)?.[1];
  if (key === undefined) {
    throw new TypeError(`Unknown reference in an app text: ${text}`);
  }

  const translate = createTranslator({
    locale,
    messages: messages as Record<string, string>,
    onError: () => {},
  });

  if (!translate.has(key) || typeof translate.raw(key) !== "string") {
    throw new TypeError(`Unknown text: ${key}`);
  }

  return (values) =>
    translate(
      key,
      Object.fromEntries(
        Object.entries(values).map(([name, value]) => [
          name,
          typeof value === "number" || typeof value === "string" ? value : "—",
        ]),
      ),
    );
}

/** Turns a text without `{name}` parts into what the user reads. */
export function resolveText(text: string, messages: AppMessages, locale: Locale): string {
  return textTemplate(text, messages, locale)({});
}
