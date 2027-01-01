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
import { Features } from "../../../../../../test/tags";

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

describe(
  "Field translations",
  { tags: [Features.General, Features.TicketFields], meta: { requirement: ["TICKET-FIELD-FR-0007"] } },
  () => {
    it("requires a nonblank label of at most 200 characters as people count them", () => {
      expect(validLabel("Ước lượng")).toBe(true);
      expect(validLabel("🤣".repeat(200))).toBe(true);
      expect(validLabel(" ")).toBe(false);
      expect(validLabel("a".repeat(201))).toBe(false);
      // The server does not take a byte order mark for a space, so it counts as a character.
      expect(validLabel(`${"a".repeat(200)}\uFEFF`)).toBe(false);
    });

    it(
      "reads no entry over 4,000 code units, however short it would be stored",
      { meta: { requirement: ["GENERAL-FR-0006"], testcase: ["TICKETS-TC-0101:2vdtfBK9"] } },
      () => {
        expect(validLabel(`a${" ".repeat(3999)}`)).toBe(true);
        expect(validLabel(`a${" ".repeat(4000)}`)).toBe(false);
      },
    );

    it(
      "takes the next-line character as a space, as the server does",
      { meta: { requirement: ["GENERAL-FR-0006", "GENERAL-FR-0001"], testcase: ["TICKETS-TC-0102:sTN0Ue0-"] } },
      () => {
        expect(validLabel(`${"a".repeat(200)}\u0085`)).toBe(true);
      },
    );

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
  },
);
