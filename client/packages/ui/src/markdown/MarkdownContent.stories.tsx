import preview from "#storybook/preview";

import { MarkdownContent } from "./MarkdownContent";

const meta = preview.meta({ component: MarkdownContent });

export const RichText = meta.story({
  args: {
    value: [
      "# Export fails on Safari",
      "The **Export** button does nothing on Safari 18. See the [release notes](https://example.com/releases).",
      "## Steps",
      "1. Open the Ticket list.\n2. Select *Export*.",
      "> It works in Chrome and Firefox.",
      "| Browser | Result |\n| --- | --- |\n| Safari 18 | Fails |\n| Chrome 140 | Works |",
      '```ts\nawait exportTickets({ format: "csv" });\n```',
    ].join("\n\n"),
  },
});

export const TaskList = meta.story({
  args: { value: "- [x] Build the release\n- [ ] Announce the release" },
});

export const CodeBlocks = meta.story({
  args: {
    value: [
      "```ts\n// Retry once\nexport async function load(id: number) {\n  return fetch(`/tickets/${id}`, { retry: 1 });\n}\n```",
      '```json\n{ "status": "Open", "count": 2, "done": false }\n```',
      "```sql\nSELECT id, title FROM tickets WHERE status = 'Open' LIMIT 10;\n```",
      "```diff\n- const retries = 0;\n+ const retries = 1;\n```",
      "```\nNo language\n```",
    ].join("\n\n"),
  },
});

/** The address of a remote image is a link, so that reading a page never contacts its host. */
export const RemoteImage = meta.story({
  args: { value: "![Screenshot of the error](https://example.com/error.png)" },
});
