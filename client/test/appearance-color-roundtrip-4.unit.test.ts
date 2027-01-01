import { test } from "vitest";

import { assertHexRoundTripRange } from "./appearance-color-roundtrip";
import { Features } from "./tags";

test(
  "round-trips opaque HEX range 4 of 4 through the wire format",
  { tags: [Features.UiKit], timeout: 300_000 },
  () => {
    assertHexRoundTripRange(12_582_912, 16_777_216);
  },
);
