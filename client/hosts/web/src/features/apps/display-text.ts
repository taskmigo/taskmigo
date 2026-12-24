import { resolveText } from "@taskmigo/foundation/locale";
import { z } from "zod";
import { isEmpty } from "./references.ts";

/** A text that people wrote in several languages. English is always there. */
export const localizedText = z.object({ en: z.string() }).catchall(z.string());

/** What the user reads for a value of a record, or nothing when it has none. */
export function displayText(value: unknown, locale: string): string | undefined {
  if (isEmpty(value)) {
    return;
  }
  if (Array.isArray(value)) {
    return value.map((item) => displayText(item, locale)).join(", ");
  }
  const localized = localizedText.safeParse(value);

  return localized.success ? resolveText(localized.data, locale) : String(value);
}
