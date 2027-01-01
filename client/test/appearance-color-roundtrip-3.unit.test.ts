import { test } from "vitest";

import { assertHexRoundTripRange } from "./appearance-color-roundtrip";
import { Features } from "./tags";

test(
  "round-trips opaque HEX range 3 of 4 through the wire format",
  { tags: [Features.UiKit], timeout: 300_000 },
  () => {
    assertHexRoundTripRange(8_388_608, 12_582_912);
  },
);
