import { createElement, type ComponentProps } from "react";
import { defaultComponents, defaultRehypePlugins, Streamdown, type StreamdownProps } from "streamdown";

import { useUiLabels } from "../labels";

function safeMarkdownUrl(url: string) {
  const candidate = url.trim();
  if (!candidate || candidate.includes("\\") || candidate.startsWith("//") || /[\t\r\n]/.test(candidate)) {
    return "";
  }
  const colon = candidate.indexOf(":");
  const boundary = candidate.search(/[/?#]/);
  if (colon === -1 || (boundary !== -1 && boundary < colon)) {
    return candidate;
  }

  return ["http", "https", "mailto"].includes(candidate.slice(0, colon).toLowerCase()) ? candidate : "";
}

// Streamdown accepts both intrinsic element props and an open custom-tag prop
// record. Accommodate both signatures without casting the component registry.
type MarkdownComponentProperties<Tag extends "a" | "img" | "input"> =
  | ComponentProps<Tag>
  | (ComponentProps<Tag> & Record<string, unknown>);

function MarkdownLink({ href, children, title }: MarkdownComponentProperties<"a">) {
  if (href) {
    return createElement(defaultComponents.a, { href, title, target: "_self" }, children);
  }

  return <span>{children}</span>;
}

// Do not disclose the viewer's network address to remote image hosts on read-only page loads.
function MarkdownImage({ src, alt, title }: MarkdownComponentProperties<"img">) {
  const label = alt || "Image reference";
  if (typeof src === "string" && src) {
    return (
      <MarkdownLink href={src} title={title}>
        {label}
      </MarkdownLink>
    );
  }

  return <span>{label}</span>;
}

// #628: Streamdown renders task list checkboxes without an accessible name.
function MarkdownTaskCheckbox({ checked, disabled, type }: MarkdownComponentProperties<"input">) {
  const labels = useUiLabels().markdown;

  return (
    <input
      type={type}
      checked={checked}
      disabled={disabled}
      readOnly
      aria-label={checked ? labels.taskCompleted : labels.taskNotCompleted}
    />
  );
}

// Exclude the raw-HTML parser and permissive URL hardener. Streamdown escapes
// HTML when raw parsing is absent; retain its sanitizer and footnote ID repair.
const rehypePlugins = Object.entries(defaultRehypePlugins)
  .filter(([name]) => name === "sanitize" || name === "undoubleClobberPrefix")
  .map(([, plugin]) => plugin);

// Only override behavior required by the URL and remote-image privacy policy, and the missing checkbox names.
export const markdownComponents = {
  a: MarkdownLink,
  img: MarkdownImage,
  input: MarkdownTaskCheckbox,
} satisfies NonNullable<StreamdownProps["components"]>;

export function MarkdownContent({ value }: { value: string }) {
  return (
    <div className="min-w-0 break-words" data-markdown-document>
      <Streamdown
        data-markdown-renderer
        mode="static"
        parseIncompleteMarkdown={false}
        controls={false}
        linkSafety={{ enabled: false }}
        rehypePlugins={rehypePlugins}
        urlTransform={safeMarkdownUrl}
        components={markdownComponents}
      >
        {value}
      </Streamdown>
    </div>
  );
}
