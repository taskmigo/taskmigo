// @module-tag feature/ui-kit

import { test } from "vitest";

import { assertHexRoundTripRange } from "./appearance-color-roundtrip";

test("round-trips opaque HEX range 3 of 4 through the wire format", () => {
  assertHexRoundTripRange(8_388_608, 12_582_912);
}, 300_000);
