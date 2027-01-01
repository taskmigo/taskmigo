import { describe, expect, it } from "vitest";
import {
  isLocale,
  isLocalePreference,
  matchAcceptLanguage,
  matchLocale,
  resolveLocale,
  resolveText,
  translationLanguages,
} from "./locale";
import { Features } from "../../../test/tags";

describe("resolveLocale", { tags: [Features.General, Features.Platform, Features.TicketFields] }, () => {
  it(
    "uses a specific preference over the provider and the browser",
    { meta: { requirement: ["GENERAL-AC-0003"] } },
    () => {
      expect(resolveLocale({ preference: "vi", provider: "ja", acceptLanguage: "en" })).toBe("vi");
    },
  );

  it(
    "follows the provider when the preference follows the provider",
    { meta: { requirement: ["GENERAL-AC-0002"] } },
    () => {
      expect(resolveLocale({ preference: "provider", provider: "ja-JP", acceptLanguage: "vi" })).toBe("ja");
    },
  );

  it(
    "falls back to the browser and then English when the provider language is unsupported",
    { meta: { requirement: ["GENERAL-AC-0002"], testcase: ["GENERAL-TC-0006:D7gbQVyH"] } },
    () => {
      expect(resolveLocale({ provider: "fr", acceptLanguage: "de;q=0.5, vi;q=0.8" })).toBe("vi");
      expect(resolveLocale({ provider: "fr", acceptLanguage: "de" })).toBe("en");
      expect(resolveLocale({})).toBe("en");
    },
  );
});

describe("tag matching", { tags: [Features.General, Features.Platform, Features.TicketFields] }, () => {
  it("maps regional tags to supported languages", { meta: { requirement: ["GENERAL-FR-0002"] } }, () => {
    expect(matchLocale("vi_VN")).toBe("vi");
    expect(matchLocale("JA-jp")).toBe("ja");
    expect(matchLocale("zh-CN")).toBeUndefined();
  });

  it(
    "orders Accept-Language by quality and ignores zero quality",
    { meta: { requirement: ["GENERAL-FR-0002"] } },
    () => {
      expect(matchAcceptLanguage("en;q=0, ja;q=0.4, vi;q=0.9")).toBe("vi");
      expect(matchAcceptLanguage("ja, vi")).toBe("ja");
    },
  );
});

describe("stored values", { tags: [Features.General, Features.Platform, Features.TicketFields] }, () => {
  it(
    "accepts only supported languages and the provider setting",
    { meta: { requirement: ["GENERAL-FR-0002"] } },
    () => {
      expect(isLocale("vi")).toBe(true);
      expect(isLocale("provider")).toBe(false);
      expect(isLocale(42)).toBe(false);
      expect(isLocalePreference("provider")).toBe(true);
      expect(isLocalePreference("ja")).toBe(true);
      expect(isLocalePreference("fr")).toBe(false);
    },
  );
});

describe(
  "resolveText",
  {
    tags: [Features.General, Features.Platform, Features.TicketFields],
    meta: { requirement: ["TICKET-FIELD-FR-0007"] },
  },
  () => {
    it("falls back to the text's own English when the viewer's translation is missing or blank", () => {
      const hours = { en: "Estimated hours", vi: "Số giờ ước tính", ja: " " };

      expect(["en", "vi", "ja", "fr"].map((locale) => resolveText(hours, locale))).toEqual([
        "Estimated hours",
        "Số giờ ước tính",
        "Estimated hours",
        "Estimated hours",
      ]);
    });

    it("offers every supported language except English by its own name", () => {
      expect(translationLanguages).toEqual([
        { id: "vi", name: "Tiếng Việt" },
        { id: "ja", name: "日本語" },
      ]);
    });
  },
);
