// @module-tag feature/ui-kit

import { test } from "vitest";

import { assertHexRoundTripRange } from "./appearance-color-roundtrip";

test("round-trips opaque HEX range 2 of 4 through the wire format", () => {
  assertHexRoundTripRange(4_194_304, 8_388_608);
}, 300_000);
