import { cleanup, render } from "@testing-library/react";
import { useState } from "react";
import { afterEach, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import { Label } from "../label";
import { ColorPicker } from "./ColorPicker";
import { Browsers, Features } from "../../../../../test/tags";

const red = "oklch(0.637 0.237 25.331)";

const picker = page.getByRole("button", { name: "Color" });
const popup = page.getByRole("dialog", { name: "Choose color" });
const hex = popup.getByLabelText("HEX");

afterEach(cleanup);

function preset(name: string) {
  return popup.getByRole("button", { name });
}

function check(name: string) {
  return preset(name).element().querySelector("[data-color-selected]");
}

function find(selector: string) {
  const element = popup.element().querySelector(selector);
  if (!element) {
    throw new Error(`The popup has no ${selector}`);
  }

  return element;
}

function DraftColor({ initial, onChange }: { initial: string; onChange: (color: string) => void }) {
  const [color, setColor] = useState(initial);

  return (
    <>
      <Label htmlFor="color">Color</Label>
      <ColorPicker
        id="color"
        value={color}
        onChange={(next) => {
          setColor(next);
          onChange(next);
        }}
        preview={<span data-testid="preview">Bug</span>}
      />
    </>
  );
}

async function openPicker(initial = red) {
  const onChange = vi.fn<(color: string) => void>();
  render(<DraftColor initial={initial} onChange={onChange} />);
  (picker.element() as HTMLElement).focus();
  await userEvent.keyboard("{Enter}");
  await expect.element(popup).toBeVisible();

  return onChange;
}

test(
  "opening shows the current color as HEX and as the selected preset",
  { tags: [Features.TicketTypes, Features.UiKit, Browsers.Fine] },
  async () => {
    const onChange = await openPicker();

    await expect.element(picker).toHaveTextContent("#FB2C36");
    await expect.element(hex).toHaveValue("#FB2C36");
    await expect.element(preset("Red")).toHaveAttribute("aria-pressed", "true");
    await expect.element(preset("Blue")).toHaveAttribute("aria-pressed", "false");
    await expect.element(preset("Blue")).toHaveAttribute("title", "Blue");
    expect(onChange).not.toHaveBeenCalled();
  },
);

test(
  "the preview shows both themes, whichever theme the page uses",
  { tags: [Features.TicketTypes, Features.UiKit, Browsers.Fine] },
  async () => {
    await openPicker();
    const root = document.documentElement;
    const previousClass = root.className;
    const light = getComputedStyle(find('[data-color-preview="light"] [data-testid="preview"]'));
    const dark = getComputedStyle(find('[data-color-preview="dark"] [data-testid="preview"]'));

    try {
      root.className = "light";
      const inks = [light.color, dark.color];
      expect(inks[0]).not.toBe(inks[1]);
      root.className = "dark";
      expect([light.color, dark.color]).toEqual(inks);
    } finally {
      root.className = previousClass;
    }
  },
);

// The expected swatch size and grid follow the pointer, so the one observation has to be made with both.
test(
  "[#648] the presets fill the width of the color area and suit the pointer",
  { tags: [Features.TicketTypes, Features.UiKit, Browsers.Fine, Browsers.Touch] },
  async () => {
    await openPicker();
    const coarse = matchMedia("(pointer: coarse)").matches;
    const size = coarse ? 44 : 24;
    const palette = find("[data-color-palette]");
    const buttons = [...palette.querySelectorAll("button")];

    // #648: the opening animation scales the popup. On a busy machine it outlasts the one second that `waitFor` allows.
    await Promise.all(
      popup
        .element()
        .getAnimations({ subtree: true })
        .map((animation) => animation.finished),
    );

    await vi.waitFor(() => {
      const bounds = palette.getBoundingClientRect();
      const boxes = buttons.map((button) => button.getBoundingClientRect());
      const firstRow = boxes.filter((box) => box.top === boxes[0]?.top);
      expect(bounds.width).toBe(find("[data-color-area]").getBoundingClientRect().width);
      expect(firstRow.at(0)?.left).toBeCloseTo(bounds.left, 0);
      expect(firstRow.at(-1)?.right).toBeCloseTo(bounds.right, 0);

      expect(boxes.map(({ width, height }) => ({ width, height }))).toEqual(
        Array.from({ length: 16 }, () => ({ width: size, height: size })),
      );
    });

    const style = getComputedStyle(palette);
    expect(style.columnGap).toBe("4px");
    if (!coarse) {
      expect(style.gridTemplateColumns.split(" ")).toHaveLength(8);
    }

    for (const button of buttons) {
      const swatch = button.querySelector("[data-color-swatch]")?.getBoundingClientRect();
      expect({ width: swatch?.width, height: swatch?.height }).toEqual({ width: size, height: size });
    }
  },
);

test(
  "keyboard focus on a preset does not select it",
  { tags: [Features.TicketTypes, Features.UiKit, Browsers.Fine] },
  async () => {
    await openPicker();
    await userEvent.keyboard("{Tab}");
    const blue = preset("Blue");
    (blue.element() as HTMLElement).focus();

    await expect.element(blue).toHaveFocus();

    // The ring fades from the first preset to this one.
    await vi.waitFor(() => {
      expect(getComputedStyle(blue.element()).boxShadow).not.toBe("none");
      expect(getComputedStyle(preset("Red").element()).boxShadow).toBe("none");
    });

    await expect.element(blue).toHaveAttribute("aria-pressed", "false");
    await expect.element(preset("Red")).toHaveAttribute("aria-pressed", "true");
    expect(check("Blue")).toBeNull();
  },
);

test(
  "choosing a preset moves the check, whose color contrasts with the swatch",
  { tags: [Features.TicketTypes, Features.UiKit, Browsers.Fine] },
  async () => {
    const onChange = await openPicker();
    const selected = getComputedStyle(find("[data-color-selected]"));

    expect(selected).toMatchObject({
      width: "14px",
      height: "14px",
      color: "rgb(255, 255, 255)",
      backgroundColor: "rgba(0, 0, 0, 0)",
    });

    await userEvent.click(preset("Yellow"));
    await expect.element(preset("Yellow")).toHaveAttribute("aria-pressed", "true");
    expect(getComputedStyle(find("[data-color-selected]")).color).toBe("rgb(0, 0, 0)");

    await userEvent.click(preset("Blue"));
    await expect.element(hex).toHaveValue("#2B7FFF");
    await expect.element(picker).toHaveTextContent("#2B7FFF");
    expect(onChange).toHaveBeenLastCalledWith(expect.stringMatching(/^oklch\(/));
    expect(popup.element().querySelectorAll("[data-color-selected]")).toHaveLength(1);
    expect(check("Blue")).not.toBeNull();
  },
);

test(
  "an unfinished HEX is marked as invalid until it names a color",
  { tags: [Features.TicketTypes, Features.UiKit, Browsers.Fine] },
  async () => {
    const onChange = await openPicker();
    await userEvent.fill(hex, "#123");

    await expect.element(hex).toHaveAttribute("aria-invalid", "true");
    await expect.element(picker).toHaveAttribute("aria-invalid", "true");

    await userEvent.fill(hex, "#a1b2c3");
    await expect.element(hex).toHaveValue("#A1B2C3");
    await expect.element(hex).toHaveAttribute("aria-invalid", "false");
    await expect.element(picker).toHaveTextContent("#A1B2C3");
    expect(onChange).toHaveBeenLastCalledWith(expect.stringMatching(/^oklch\(/));
  },
);

const wideGamut = {
  meta: { requirement: ["TICKET-TYPE-UI-0001"], testcase: ["TICKET-SCREENS-TC-0111:7Xxk9CiW"] },
};

test(
  "a wide-gamut color has no HEX and stays until another color is chosen",
  { ...wideGamut, tags: [Features.TicketTypes, Features.UiKit, Browsers.Fine] },
  async () => {
    const onChange = await openPicker("oklch(0.7 0.4 30)");

    await expect.element(hex).toHaveValue("");
    await expect.element(picker).toHaveTextContent("No HEX equivalent");
    await expect.element(popup.getByText(/^This color has no exact HEX equivalent\./)).toBeVisible();
    expect(onChange).not.toHaveBeenCalled();

    await userEvent.click(preset("Green"));
    await expect.element(hex).toHaveValue("#009A60");
    await expect.element(picker).toHaveTextContent("#009A60");
    expect(onChange).toHaveBeenLastCalledWith(expect.stringMatching(/^oklch\(/));
  },
);

test("the arrow keys change the hue", { tags: [Features.TicketTypes, Features.UiKit, Browsers.Fine] }, async () => {
  const onChange = await openPicker();
  (popup.getByRole("slider", { name: "Hue" }).element() as HTMLElement).focus();
  await userEvent.keyboard("{ArrowRight}");

  await expect.element(hex).not.toHaveValue("#FB2C36");
  expect(onChange).toHaveBeenLastCalledWith(expect.stringMatching(/^oklch\(/));
});

test(
  "Escape closes the picker and returns focus to its button",
  { tags: [Features.TicketTypes, Features.UiKit, Browsers.Fine] },
  async () => {
    await openPicker();
    await userEvent.keyboard("{Escape}");

    await expect.element(popup).not.toBeInTheDocument();
    await expect.element(picker).toHaveFocus();
  },
);
