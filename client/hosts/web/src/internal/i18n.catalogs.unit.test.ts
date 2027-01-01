import { supportedLocales } from "@taskmigo/foundation/locale";
import { describe, expect, it } from "vitest";
import en from "../../messages/en.json";
import ja from "../../messages/ja.json";
import vi from "../../messages/vi.json";
import { Features } from "../../../../test/tags";

const catalogs = { en, vi, ja } as const;

function flatten(tree: object, prefix = ""): Map<string, string> {
  return new Map(
    Object.entries(tree).flatMap(([key, value]): [string, string][] =>
      typeof value === "string" ? [[`${prefix}${key}`, value]] : [...flatten(value as object, `${prefix}${key}.`)],
    ),
  );
}

const placeholders = (text: string) => [...text.matchAll(/\{(\w+)/g)].map((match) => match[1]).toSorted();

describe("message catalogs", { tags: [Features.General] }, () => {
  it(
    "ship every supported language",
    { meta: { requirement: ["GENERAL-FR-0002"], testcase: ["GENERAL-TC-0007:d4DiUvJs"] } },
    () => {
      expect(Object.keys(catalogs).toSorted()).toEqual([...supportedLocales].toSorted());
    },
  );

  for (const locale of ["vi", "ja"] as const) {
    const source = flatten(en);
    const translated = flatten(catalogs[locale]);

    it(`${locale} has exactly the English keys`, { meta: { requirement: ["GENERAL-FR-0002"] } }, () => {
      expect([...translated.keys()].toSorted()).toEqual([...source.keys()].toSorted());
    });

    it(
      `${locale} has no empty text and keeps every placeholder`,
      { meta: { requirement: ["GENERAL-FR-0002"], testcase: ["GENERAL-TC-0007:d4DiUvJs"] } },
      () => {
        for (const [key, text] of translated) {
          expect(text.trim(), key).not.toBe("");
          expect(placeholders(text), key).toEqual(placeholders(source.get(key) ?? ""));
        }
      },
    );
  }
});
