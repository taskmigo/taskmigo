import type { TranslationLanguage } from "@taskmigo/foundation/locale";
import { countCharacters } from "@taskmigo/foundation/text";
import type { LocalizedLabels } from "@taskmigo/protocol";

export const maximumLabelLength = 200;

/** The server reads no longer entry. */
const maximumEnteredUnits = 4000;

/** One translatable text: the field label, or the label of the ENUM option with the given key. */
export interface TranslationTarget {
  id: string;
  optionKey?: string;
  labels: LocalizedLabels;
}

export function validLabel(text: string) {
  // The limit applies to the text the server stores, which composes it and leaves single spaces.
  const stored = text
    .normalize("NFC")
    .replaceAll(/\p{White_Space}+/gu, " ")
    .replaceAll(/^ | $/g, "");

  return stored.length > 0 && text.length <= maximumEnteredUnits && countCharacters(stored) <= maximumLabelLength;
}

function translated(labels: LocalizedLabels, language: string) {
  return !!labels[language]?.trim();
}

/** Labels with one translation replaced. A blank translation is absent; it never becomes stored text. */
export function withTranslation(labels: LocalizedLabels, language: string, text: string): LocalizedLabels {
  const next = { ...labels, [language]: text };
  if (!text.trim()) {
    delete next[language];
  }

  return next;
}

/** Only texts written in the language count; English fallback does not. */
export function coverage(targets: readonly TranslationTarget[], language: string) {
  return { done: targets.filter(({ labels }) => translated(labels, language)).length, total: targets.length };
}

export function startedLanguages(targets: readonly TranslationTarget[], languages: readonly TranslationLanguage[]) {
  return languages.filter(({ id }) => coverage(targets, id).done > 0).length;
}

const languageNames = new Map<string, Intl.DisplayNames>();

/** Building a formatter is slow, and the search asks for the same few on every key press. */
function namesIn(locale: string) {
  let names = languageNames.get(locale);
  if (!names) {
    names = new Intl.DisplayNames([locale], { type: "language", fallback: "none" });
    languageNames.set(locale, names);
  }

  return names;
}

/** Everything a language can be found by. Only its own name is displayed. */
export function languageSearchText(language: TranslationLanguage, viewerLocale: string): string {
  const names = [viewerLocale, "en"].map((locale) => namesIn(locale).of(language.id));

  return [language.name, ...names, language.id].filter(Boolean).join("\n").toLocaleLowerCase(viewerLocale);
}

function matchesSearch(language: TranslationLanguage, term: string, viewerLocale: string) {
  return !term || languageSearchText(language, viewerLocale).includes(term);
}

export type CoverageFilter = "all" | "incomplete" | "complete";

export function filterLanguages(
  languages: readonly TranslationLanguage[],
  targets: readonly TranslationTarget[],
  { search, filter, viewerLocale }: { search: string; filter: CoverageFilter; viewerLocale: string },
) {
  const term = search.trim().toLocaleLowerCase(viewerLocale);

  return languages.filter((language) => {
    const { done, total } = coverage(targets, language.id);

    return (
      (filter === "all" || (filter === "complete") === (done === total)) && matchesSearch(language, term, viewerLocale)
    );
  });
}

/** The translations that are too long to store, in display order. */
export function invalidTranslations(targets: readonly TranslationTarget[], languages: readonly TranslationLanguage[]) {
  return languages.flatMap((language) =>
    targets
      .filter(({ labels }) => translated(labels, language.id) && !validLabel(labels[language.id] ?? ""))
      .map((target) => ({ language, target })),
  );
}

/** The label changes to send: languages that kept their text are omitted and removed translations are `null`. */
export function labelPatch(saved: LocalizedLabels, draft: LocalizedLabels): Record<string, string | null> {
  return Object.fromEntries(
    [...new Set([...Object.keys(saved), ...Object.keys(draft)])]
      .filter((language) => saved[language] !== draft[language])
      // The server's PATCH contract distinguishes null (remove) from an omitted language (keep).
      // oxlint-disable-next-line unicorn/no-null
      .map((language) => [language, draft[language] ?? null]),
  );
}
