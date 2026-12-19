import { createTranslator } from "next-intl";
import english from "../../messages/en.json";

/// Server-side translator for tests, backed by the real English catalog.
export function englishTranslator(namespace: string) {
  return createTranslator({ locale: "en", messages: english, namespace } as never);
}

export { default as english } from "../../messages/en.json";
