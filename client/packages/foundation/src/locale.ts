export const supportedLocales = ["en", "vi", "ja"] as const;

export type Locale = (typeof supportedLocales)[number];

export const defaultLocale: Locale = "en";

/// A stored language setting: one specific language, or `provider` to follow the sign-in provider.
export type LocalePreference = Locale | "provider";

export const localeNames: Readonly<Record<Locale, string>> = { en: "English", vi: "Tiếng Việt", ja: "日本語" };

/// Text written by people in several languages. Only the default language is always present.
export type LocalizedText = { [language: string]: string } & { en: string };

/// The text in the viewer's language, or the text's own default-language version when that translation is missing.
export function resolveText(text: LocalizedText, locale: string): string {
  const translation = text[locale];

  return translation?.trim() ? translation : text.en;
}

/// A language a text can be translated into.
export interface TranslationLanguage {
  id: string;
  /// The language's own name for itself.
  name: string;
}

/// Every supported language except the default one, whose text is mandatory.
export const translationLanguages: readonly TranslationLanguage[] = supportedLocales
  .filter((locale) => locale !== defaultLocale)
  .map((locale) => ({ id: locale, name: localeNames[locale] }));

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (supportedLocales as readonly string[]).includes(value);
}

export function isLocalePreference(value: unknown): value is LocalePreference {
  return value === "provider" || isLocale(value);
}

/// Maps a BCP 47 tag such as `ja-JP` or `vi_VN` to a supported language, or `undefined`.
export function matchLocale(tag: string | null | undefined): Locale | undefined {
  const language = tag?.trim().toLowerCase().split(/[-_]/, 1)[0];

  return isLocale(language) ? language : undefined;
}

/// Picks the first supported language of an `Accept-Language` header, honouring quality values.
export function matchAcceptLanguage(header: string | null | undefined): Locale | undefined {
  return (header ?? "")
    .split(",")
    .map((part, index) => {
      const [tag = "", ...parameters] = part.trim().split(";");
      const quality = parameters.map((parameter) => /^\s*q=([\d.]+)\s*$/.exec(parameter)?.[1]).find(Boolean);

      return { tag, index, quality: quality === undefined ? 1 : Number(quality) };
    })
    .filter(({ quality }) => quality > 0)
    .toSorted((a, b) => b.quality - a.quality || a.index - b.index)
    .map(({ tag }) => matchLocale(tag))
    .find((locale) => locale !== undefined);
}

export interface LocaleSources {
  /// The user's stored language setting.
  preference?: LocalePreference | undefined;
  /// The `locale` claim reported by the sign-in provider.
  provider?: string | undefined;
  /// The browser's `Accept-Language` header.
  acceptLanguage?: string | null | undefined;
}

/// A specific preference wins; otherwise the provider's language, the browser's, then the default.
export function resolveLocale({ preference, provider, acceptLanguage }: LocaleSources): Locale {
  if (isLocale(preference)) {
    return preference;
  }

  return matchLocale(provider) ?? matchAcceptLanguage(acceptLanguage) ?? defaultLocale;
}
