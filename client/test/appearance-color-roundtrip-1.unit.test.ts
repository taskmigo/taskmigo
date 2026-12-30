// @module-tag feature/ui-kit

import { test } from "vitest";

import { assertHexRoundTripRange } from "./appearance-color-roundtrip";

test("round-trips opaque HEX range 1 of 4 through the wire format", () => {
  assertHexRoundTripRange(0, 4_194_304);
}, 300_000);
