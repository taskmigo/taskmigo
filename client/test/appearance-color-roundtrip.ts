import { expect } from "vitest";

import { isAppearanceColor } from "../packages/ui/src/colors/appearance-color";
import { appearanceColorToHex, hexToAppearanceColor } from "../packages/ui/src/colors/appearance-color-conversion";

/** Exercise the real wire converter and validator for every color in [start, end). */
export function assertHexRoundTripRange(start: number, end: number) {
  let checked = 0;
  for (let value = start; value < end; value++) {
    const hex = "#" + value.toString(16).padStart(6, "0");
    const wire = hexToAppearanceColor(hex);
    if (!wire || !isAppearanceColor(wire) || appearanceColorToHex(wire) !== hex) {
      throw new Error(`HEX round-trip failed: ${hex} -> ${wire} -> ${wire && appearanceColorToHex(wire)}`);
    }
    checked++;
  }
  expect(checked).toBe(end - start);
}
