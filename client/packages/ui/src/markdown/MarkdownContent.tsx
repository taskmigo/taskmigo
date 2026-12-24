import { createElement, type ComponentProps } from "react";
import { defaultComponents, defaultRehypePlugins, Streamdown, type StreamdownProps } from "streamdown";

import { useUiLabels } from "../labels";
import { taskItem, checkedMarker, uncheckedMarker } from "./markdown-checklist";
import { safeMarkdownUrl } from "./markdown-url";

// Streamdown accepts both intrinsic element props and an open custom-tag prop
// record. Accommodate both signatures without casting the component registry.
type MarkdownComponentProperties<Tag extends "a" | "img" | "input" | "li"> =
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

function MarkdownListItem(properties: MarkdownComponentProperties<"li">) {
  if (!properties.className?.split(" ").includes("task-list-item")) {
    return createElement(defaultComponents.li, properties);
  }

  return createElement(defaultComponents.li, {
    ...properties,
    className: [properties.className, taskItem, "py-0 not-last:mb-1"].join(" "),
  });
}

// #628: Streamdown renders task list checkboxes without an accessible name.
function MarkdownTaskCheckbox({ checked, disabled, type }: MarkdownComponentProperties<"input">) {
  const labels = useUiLabels().markdown;

  return (
    <>
      <span aria-hidden="true" className={checked ? checkedMarker : uncheckedMarker} />
      <input
        className="sr-only"
        type={type}
        checked={checked}
        disabled={disabled}
        readOnly
        aria-label={checked ? labels.taskCompleted : labels.taskNotCompleted}
      />
    </>
  );
}

// Exclude the raw-HTML parser and permissive URL hardener. Streamdown escapes
// HTML when raw parsing is absent; retain its sanitizer and footnote ID repair.
const rehypePlugins = Object.entries(defaultRehypePlugins)
  .filter(([name]) => name === "sanitize" || name === "undoubleClobberPrefix")
  .map(([, plugin]) => plugin);

export const markdownComponents = {
  a: MarkdownLink,
  img: MarkdownImage,
  input: MarkdownTaskCheckbox,
  li: MarkdownListItem,
} satisfies NonNullable<StreamdownProps["components"]>;

export function MarkdownContent({ value }: { value: string }) {
  return (
    <div className="min-w-0 break-words" data-markdown-document>
      <Streamdown
        data-markdown-renderer
        className="[&>.contains-task-list:not(:first-child)]:mt-4"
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
