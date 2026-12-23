import { useState, type ComponentProps } from "react";
import { fn } from "storybook/test";

import preview from "#storybook/preview";

import { Label } from "../entries/label";
import { ColorPicker } from "./ColorPicker";

/** The owning form keeps the draft color. */
function DraftColor({ value, onChange, ...properties }: ComponentProps<typeof ColorPicker>) {
  const [color, setColor] = useState(value);

  return (
    <div className="w-72 space-y-2">
      <Label htmlFor={properties.id}>Color</Label>
      <ColorPicker
        {...properties}
        value={color}
        onChange={(next) => {
          setColor(next);
          onChange(next);
        }}
      />
    </div>
  );
}

const meta = preview.meta({
  component: ColorPicker,
  args: { id: "type-color", value: "oklch(0.637 0.237 25.331)", onChange: fn() },
  render: (properties) => <DraftColor {...properties} />,
});

export const Closed = meta.story();

export const Open = meta.story({
  args: { preview: <span className="text-sm">Bug</span> },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Color" }));
  },
});

export const Disabled = meta.story({ args: { disabled: true } });

export const InvalidColor = meta.story({ args: { value: "#12" } });

/** An OKLCH color outside sRGB has no HEX value to show. */
export const WideGamut = meta.story({ args: { value: "oklch(0.7 0.3 150)" } });
