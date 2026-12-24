import { fn } from "storybook/test";
import preview from "#storybook/preview";

import { Button } from "../button";
import { StatusScreen } from "./StatusScreen";

const meta = preview.meta({
  title: "components/StatusScreen",
  component: StatusScreen,
  args: { onLeft: fn() },
  parameters: { layout: "fullscreen" },
});

export const Progress = meta.story({ args: { status: "Connecting workspace…" } });

export const Failure = meta.story({
  args: {
    status: "Unable to connect to workspace",
    tone: "failure",
    children: <Button variant="outline">Try again</Button>,
  },
});
