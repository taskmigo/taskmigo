import { describe, expect, it } from "vitest";
import { ticketType } from "#/features/ticketing/model.ts";
import { defaultTicketTypeAppearance, resolveTicketTypeAppearance } from "./TicketTypeBadge";
import { Features } from "../../../../../../test/tags";

describe("Ticket Type appearance", { tags: [Features.TicketTypes] }, () => {
  it("keeps recognized metadata independently of the type name", () => {
    expect(resolveTicketTypeAppearance({ color: "oklch(0.637 0.237 25.331)", icon: "BUG" })).toEqual({
      color: "oklch(0.637 0.237 25.331)",
      icon: "BUG",
    });
  });

  it.each([
    undefined,
    { color: "#ff0000", icon: "BUG" },
    { color: "oklch(0.637 0.237 25.331)", icon: "unknown" },
    { color: "oklch(0.637 0.237 25.331)", icon: "constructor" },
    { color: undefined, icon: "BUG" },
    { color: "oklch(0.637 0.237 25.331)", icon: undefined },
  ])("falls back to neutral for missing or unrecognized metadata", (type) => {
    expect(resolveTicketTypeAppearance(type)).toEqual(defaultTicketTypeAppearance);
  });

  it.each(['{"color":null,"icon":"BUG"}', '{"color":42,"icon":[]}', "{}"])(
    "normalizes absent or non-string wire appearance without rejecting the Type: %s",
    (wire) => {
      const type = ticketType.parse({ id: "type-id", name: "Custom type", status: "ACTIVE", ...JSON.parse(wire) });
      expect(type.name).toBe("Custom type");
      expect(resolveTicketTypeAppearance(type)).toEqual(defaultTicketTypeAppearance);
    },
  );
});
