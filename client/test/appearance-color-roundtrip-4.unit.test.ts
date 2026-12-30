// @module-tag feature/ui-kit

import { test } from "vitest";

import { assertHexRoundTripRange } from "./appearance-color-roundtrip";

test("round-trips opaque HEX range 4 of 4 through the wire format", () => {
  assertHexRoundTripRange(12_582_912, 16_777_216);
}, 300_000);
