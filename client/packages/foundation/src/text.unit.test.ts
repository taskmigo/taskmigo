// @module-tag feature/general
// @module-tag feature/platform

import { readFileSync } from "node:fs";

import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { countCharacters } from "./text";

const conformanceFile = new URL("../../../../testing/unicode/GraphemeBreakTest.txt", import.meta.url);

it("counts generated printable ASCII characters", () => {
  fc.assert(
    fc.property(fc.array(fc.integer({ min: 0x20, max: 0x7e })), (characters) => {
      expect(countCharacters(String.fromCharCode(...characters))).toBe(characters.length);
    }),
  );
});

// Official Unicode conformance data in the repository-level `testing/unicode`, shared with the server tests.
// Each data line is its own test, named by its line number in the file and its ÷/× code point sequence.
const conformance = readFileSync(conformanceFile, "utf8")
  .split("\n")
  .map((line, index) => ({ lineNumber: index + 1, body: line.split("#")[0]?.trim() ?? "" }))
  .filter(({ body }) => body !== "")
  .map(({ lineNumber, body }) => {
    const clusters: number[][] = [];
    let current: number[] = [];
    for (const token of body.split(/\s+/)) {
      if (token === "\u00F7") {
        if (current.length > 0) {
          clusters.push(current);
        }
        current = [];
      } else if (token !== "\u00D7") {
        current.push(Number.parseInt(token, 16));
      }
    }
    if (current.length > 0) {
      clusters.push(current);
    }

    return {
      name: "line " + lineNumber + ": " + body,
      text: String.fromCodePoint(...clusters.flat()),
      expected: clusters.length,
    };
  });

describe("countCharacters against Unicode GraphemeBreakTest", () => {
  it("uses the Unicode 17.0.0 data", { meta: { testcase: ["GENERAL-TC-0001:2R8V3ZHd"] } }, () => {
    const header = readFileSync(conformanceFile, "utf8").split("\n")[0];

    expect(header).toBe("# GraphemeBreakTest-17.0.0.txt");
    expect(conformance.length).toBeGreaterThan(700);
  });

  it.each(conformance)("[#560] $name", { meta: { requirement: ["GENERAL-FR-0001"] } }, ({ text, expected }) => {
    expect(countCharacters(text)).toBe(expected);
  });
});
