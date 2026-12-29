import { useState } from "react";
import { page } from "vitest/browser";
import { MarkdownEditor } from "../MarkdownEditor";

/** The editor with a value of its own. Its header is sticky and must not cover the first line, and pages leave space beside it. */
export function DocumentEditor({ source = "" }: { source?: string }) {
  const [value, setValue] = useState(source);

  return (
    <div className="px-6 pt-16">
      <MarkdownEditor value={value} onChange={setValue} label="Description" />
    </div>
  );
}

export const button = (name: string) => page.getByRole("button", { name, exact: true });
