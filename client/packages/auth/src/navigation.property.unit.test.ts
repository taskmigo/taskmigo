import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { AuthNavigation } from "./navigation";
import { Features } from "../../../test/tags";

const appUrl = new URL("https://app.example.test/");

const navigation = new AuthNavigation({
  appUrl,
  callbackUrl: new URL("/api/auth/callback", appUrl),
  postLogoutRedirectUrl: appUrl,
  defaultReturnTo: "/overview",
});

// Pieces that change where a browser goes: schemes, authorities, slashes, encodings and the characters URL parsing drops.
const piece = fc.constantFrom(
  "/",
  "//",
  "\\",
  "..",
  ".",
  "/.",
  "%2e",
  "/.//app.example.test",
  "%2f",
  "%5c",
  "@",
  ":",
  "?",
  "#",
  "\t",
  "\n",
  " ",
  "https:",
  "javascript:",
  "evil.example",
  "app.example.test",
);

const candidate = fc.oneof(
  fc.string({ unit: "binary" }),
  fc.array(fc.oneof(piece, fc.string({ maxLength: 4 })), { maxLength: 10 }).map((parts) => parts.join("")),
  fc.webUrl(),
);

describe("[#863] a return target", { tags: [Features.Authentication] }, () => {
  it("always stays on the application origin", { meta: { testcase: ["WORKSPACE-TC-0362:PVCwhrB8"] } }, async () => {
    await fc.assert(
      fc.property(candidate, (value) => {
        // Sign-in resolves at its start, keeps the result and resolves that again at its end.
        const kept = navigation.resolveReturnTo(value);
        expect(kept).not.toMatch(/^\/\//);
        expect(new URL(kept, appUrl).origin).toBe(appUrl.origin);
        expect(navigation.returnToUrl(kept).origin).toBe(appUrl.origin);
        expect(navigation.returnToUrl(value).origin).toBe(appUrl.origin);
      }),
      { numRuns: 1000 },
    );
  });
});
