---
type: Architecture
title: "MarkdownContent component specification"
description: "Read-only semantic Markdown rendering and safe reference handling."
tags:
  - ui
  - component
  - architecture
---

# MarkdownContent

## Overview

Use MarkdownContent to display a complete Markdown document without mounting an editor. The component renders read-only semantic content with the shared theme and does not own document state.

## Visual anatomy

![MarkdownContent anatomy: semantic document, headings and text blocks, safe link or image reference and structured content.](assets/anatomy.svg)

## Dimensions and layout

![MarkdownContent blueprint: fluid width, content-driven height and renderer-owned typography and block spacing.](assets/dimensions.svg)

The [design system](../../../../DESIGN.md) owns shared semantic color and typography roles. The native document renderer owns block layout and spacing.

## Color specification

![MarkdownContent color mapping: annotated regions and applicable states point to their semantic CSS variables or runtime color sources.](assets/colors.svg)

See [Default Theme Tokens](../../../../DESIGN.md#default-theme-tokens) for shared Light and Dark values.

## Interaction

Render complete Markdown rather than repairing unfinished source. CommonMark and supported GFM content retain their semantic roles, including tables, strikethrough and read-only task indicators. Raw HTML remains inert text.

Safe links are navigable in the same browsing context. Relative references and HTTP, HTTPS and mailto URLs are permitted by the URL policy; unsafe schemes, protocol-relative destinations, backslashes and embedded control characters are rejected. Rejected destinations remain text. Image references are labeled links rather than automatically fetched images, avoiding disclosure of the viewer's network address on document load.

## Accessibility

**Keyboard navigation:** Supported for navigable links; the document itself adds no editing tab stop. Headings, lists, tables and quotations retain semantic structure. Task indicators are read-only. Image references retain descriptive alternative text or a fallback label. Preserve visible link focus, readable text, semantic contrast and reflow in both themes.

**Standards:** [WCAG 2.2](https://www.w3.org/TR/WCAG22/).

## Props

| Prop               | Type / values | Default | Description                         |
| ------------------ | ------------- | ------- | ----------------------------------- |
| `value` (required) | string        | —       | Complete Markdown source to render. |

## Architecture

The consumer owns the Markdown source. MarkdownContent owns read-only document presentation and the reference safety and privacy boundary; the native renderer owns supported syntax and semantic block layout. No editing, history or persistent state is mounted.

```mermaid
flowchart LR
    Consumer["Consumer: source"] --> Document["MarkdownContent"]
    Document --> Renderer["Semantic static rendering"]
    Renderer --> References["Safe links and image references"]
```

## Acceptance criteria

- Render supported Markdown as semantic, non-editable content without repairing unfinished source.
- Raw HTML is inert and rejected URL destinations are not clickable.
- Safe links remain available and image references do not trigger automatic image requests.
- Task indicators remain read-only and supported structured blocks retain semantic roles.
