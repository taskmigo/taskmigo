// Properties of the guarantees in docs/architecture/redaction.md, over data that no example lists.
import * as fc from "fast-check";
import { expect, it } from "vitest";
import { redactField, redactText, redactTelemetryText } from "./redaction";
import { Features } from "../../../../test/tags";

// Fragments that the rules look for, mixed with anything else, so that the scan has something to find.
const fragment = fc.oneof(
  fc.string({ unit: "grapheme", maxLength: 12 }),
  fc.constantFrom("Bearer ", "Basic ", "password=", "token: ", "?code=", "&state=", "@example.com", "eyJ", ".", " "),
  fc.string({ unit: fc.constantFrom(..."abcdefghijklmnopqrstuvwxyzABCDEF0123456789-_"), minLength: 16, maxLength: 40 }),
);

const text = fc.array(fragment, { maxLength: 8 }).map((parts) => parts.join(""));

it.each([
  ["text", redactText],
  ["telemetry text", redactTelemetryText],
])("masking %s twice changes nothing more", { tags: [Features.Platform] }, async (_, redact) => {
  await fc.assert(
    fc.property(text, (value) => {
      const once = redact(value);
      expect(redact(once)).toBe(once);
    }),
  );
});

it("a sensitive field name masks any value, however it is nested", { tags: [Features.Platform] }, async () => {
  const name = fc.constantFrom("password", "passwordHash", "api_key", "refresh-token", "sessionId", "user.email");
  const secret = fc.string({ minLength: 8 }).map((value) => `secret-${value}`);

  await fc.assert(
    fc.property(name, secret, fc.array(fc.constantFrom("a", "items"), { maxLength: 5 }), (key, value, path) => {
      let nested: unknown = { [key]: value };
      for (const part of path) {
        nested = { [part]: nested };
      }

      expect(JSON.stringify(redactField("payload", nested))).not.toContain(JSON.stringify(value).slice(1, -1));
    }),
  );
});
