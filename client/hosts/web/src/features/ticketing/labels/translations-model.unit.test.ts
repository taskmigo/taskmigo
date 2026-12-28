import { translationLanguages } from "@taskmigo/foundation/locale";
import { describe, expect, it } from "vitest";
import {
  coverage,
  filterLanguages,
  invalidTranslations,
  labelPatch,
  startedLanguages,
  validLabel,
  withTranslation,
  type TranslationTarget,
} from "./translations-model";

const issue = ["taskmigo/taskmigo#598"];

const priority: TranslationTarget[] = [
  { id: "field", labels: { en: "Priority", vi: "Mức độ ưu tiên" } },
  { id: "low", optionKey: "low", labels: { en: "Low", vi: "Thấp" } },
  { id: "medium", optionKey: "medium", labels: { en: "Medium", vi: "Trung bình" } },
  { id: "high", optionKey: "high", labels: { en: "High", vi: "Cao" } },
  { id: "critical", optionKey: "critical", labels: { en: "Critical", vi: " " } },
];

const languages = [...translationLanguages, { id: "de", name: "Deutsch" }, { id: "zh-Hans", name: "简体中文" }];

const find = (search: string, filter: "all" | "incomplete" | "complete" = "all") =>
  filterLanguages(languages, priority, { search, filter, viewerLocale: "en" }).map(({ id }) => id);

describe("Field translations", { meta: { requirement: ["TICKET-FIELD-FR-0007"], issue } }, () => {
  it("requires a nonblank label of at most 200 characters as people count them", () => {
    expect(validLabel("Ước lượng")).toBe(true);
    expect(validLabel("🤣".repeat(200))).toBe(true);
    expect(validLabel(" ")).toBe(false);
    expect(validLabel("a".repeat(201))).toBe(false);
  });

  it("counts only explicit translations of the field and every current option", () => {
    expect(coverage(priority, "vi")).toEqual({ done: 4, total: 5 });
    expect(coverage(priority.slice(0, 4), "vi")).toEqual({ done: 4, total: 4 });
    expect(coverage(priority, "ja")).toEqual({ done: 0, total: 5 });
    expect(startedLanguages(priority, languages)).toBe(1);
  });

  it("finds a language by its own name, another name or its code", () => {
    expect(find("tiếng")).toEqual(["vi"]);
    expect(find("vietnamese")).toEqual(["vi"]);
    expect(find("german")).toEqual(["de"]);
    expect(find("zh-hans")).toEqual(["zh-Hans"]);
    expect(find("klingon")).toEqual([]);
  });

  it("filters by completion", () => {
    expect(find("", "complete")).toEqual([]);
    expect(find("", "incomplete")).toEqual(languages.map(({ id }) => id));

    expect(
      filterLanguages(languages, priority.slice(0, 4), { search: "", filter: "complete", viewerLocale: "en" }),
    ).toEqual([languages[0]]);
  });

  it("treats a blanked translation as absent and names the text that is too long", () => {
    expect(withTranslation({ en: "Low", vi: "Thấp" }, "vi", "  ")).toEqual({ en: "Low" });

    const tooLong = [{ id: "low", optionKey: "low", labels: { en: "Low", ja: "低".repeat(201) } }];

    expect(invalidTranslations([...priority, ...tooLong], languages)).toEqual([
      { language: { id: "ja", name: "日本語" }, target: tooLong[0] },
    ]);
  });

  it("sends only changed languages and removes a cleared translation", () => {
    expect(labelPatch({ en: "Effort", vi: "Công sức", ja: "工数" }, { en: "Effort", vi: "Nỗ lực" })).toEqual({
      vi: "Nỗ lực",
      // oxlint-disable-next-line unicorn/no-null
      ja: null,
    });

    expect(labelPatch({ en: "Effort" }, { en: "Effort" })).toEqual({});
  });
});
