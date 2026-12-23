import addonA11y from "@storybook/addon-a11y";
import addonDocs from "@storybook/addon-docs";
import { definePreview } from "@storybook/react-vite";
import { useLayoutEffect, type ReactNode } from "react";

import "./preview.css";

interface ThemeProperties {
  appearance: string;
  color: string;
  children: ReactNode;
}

/** Selects the theme on the root element, as the application does, so popovers follow it too. */
function Theme({ appearance, color, children }: ThemeProperties) {
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.classList.remove("light", "dark");
    root.classList.add(appearance);
    root.dataset["themeColor"] = color;
  }, [appearance, color]);

  return children;
}

export default definePreview({
  addons: [addonDocs(), addonA11y()],
  tags: ["autodocs"],
  parameters: {
    // A story fails its test when axe-core finds a violation.
    a11y: { test: "error" },
    // The theme owns the canvas color.
    backgrounds: { disable: true },
  },
  initialGlobals: { appearance: "light", themeColor: "indigo" },
  globalTypes: {
    appearance: {
      description: "Appearance",
      toolbar: { icon: "contrast", dynamicTitle: true, items: ["light", "dark"] },
    },
    themeColor: {
      description: "Theme color",
      toolbar: { icon: "paintbrush", dynamicTitle: true, items: ["indigo", "blue"] },
    },
  },
  decorators: [
    (Story, { globals }) => (
      <Theme appearance={String(globals["appearance"])} color={String(globals["themeColor"])}>
        <Story />
      </Theme>
    ),
  ],
});
