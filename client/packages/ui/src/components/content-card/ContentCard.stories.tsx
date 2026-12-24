import preview from "#storybook/preview";

import { ContentCard } from "./ContentCard";

const meta = preview.meta({ title: "components/ContentCard", component: ContentCard });

export const Default = meta.story({
  args: {
    "aria-labelledby": "release-notes",
    children: (
      <>
        <h2 id="release-notes" className="text-lg font-semibold">
          Release notes
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">Exports now keep the order of the Ticket list.</p>
      </>
    ),
  },
});
