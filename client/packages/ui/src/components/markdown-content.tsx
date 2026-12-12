import type { ComponentProps } from "react";
import Markdown, { defaultUrlTransform, type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

function safeMarkdownUrl(value: string, key: string) {
  const safe = defaultUrlTransform(value);
  if (!safe) {
    return undefined;
  }
  const explicitScheme = /^[a-z][a-z0-9+.-]*:/i.test(safe);
  const allowedScheme = key === "src" ? /^https?:/i : /^(?:https?|mailto):/i;
  return explicitScheme && !allowedScheme.test(safe) ? undefined : safe;
}

function MarkdownTable({ children }: ComponentProps<"table">) {
  return (
    <div className="typeset-scroll">
      <table>{children}</table>
    </div>
  );
}

// Image references stay readable without silently making a request to a user-supplied URL.
function MarkdownImageReference({ src, alt }: ComponentProps<"img">) {
  const label = alt ? "Image: " + alt : "Image reference";
  return src ? <a href={src}>{label}</a> : <span>{label}</span>;
}

const components: Components = {
  table: MarkdownTable,
  img: MarkdownImageReference,
};

export function MarkdownContent({ value }: { value: string }) {
  return (
    <div className="typeset min-w-0 break-words [--typeset-size:1rem]">
      <Markdown remarkPlugins={[remarkGfm]} components={components} urlTransform={safeMarkdownUrl}>
        {value}
      </Markdown>
    </div>
  );
}
