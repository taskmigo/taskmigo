import { Plus } from "lucide-react";
import { fn } from "storybook/test";

import preview from "#storybook/preview";

import { Button } from "./Button";

const meta = preview.meta({
  component: Button,
  args: { children: "Save changes", onClick: fn() },
});

export const Default = meta.story();

export const Variants = meta.story({
  render: () => (
    <div className="flex flex-wrap items-center gap-2">
      <Button>Create ticket</Button>
      <Button variant="outline">Cancel</Button>
      <Button variant="secondary">Continue</Button>
      <Button variant="ghost">Back</Button>
      <Button variant="destructive">Delete person</Button>
      <Button variant="link">View history</Button>
    </div>
  ),
});

export const Sizes = meta.story({
  render: () => (
    <div className="flex flex-wrap items-center gap-2">
      <Button size="xs">Extra small</Button>
      <Button size="sm">Small</Button>
      <Button>Medium</Button>
      <Button size="lg">Large</Button>
    </div>
  ),
});

export const IconOnly = meta.story({
  args: { iconOnly: true, "aria-label": "Add field", children: <Plus aria-hidden="true" /> },
});

export const Disabled = meta.story({ args: { disabled: true } });

export const LongLabel = meta.story({
  args: { children: "Save changes and notify everyone who follows this ticket" },
  decorators: [
    (Story) => (
      <div className="w-56">
        <Story />
      </div>
    ),
  ],
});
