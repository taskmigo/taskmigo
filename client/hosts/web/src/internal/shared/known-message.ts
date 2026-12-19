/** The part of a next-intl translator needed to translate values the server reports. */
interface KnownTranslator {
  (key: never): string;
  has(key: never): boolean;
}

/** Translates a value the server reports (such as a status); an unknown value is shown as reported. */
export function knownMessage(t: unknown, value: string): string {
  const translator = t as KnownTranslator;

  return translator.has(value as never) ? translator(value as never) : value;
}
