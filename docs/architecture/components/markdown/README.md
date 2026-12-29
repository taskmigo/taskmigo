---
type: Architecture
title: "Markdown content and editor"
description: "Reusable public contract for Markdown content and editor."
tags:
  - ui
  - component
  - architecture
---

# Markdown content and editor

Render safe read-only Markdown or edit Markdown through visual and source modes with round-trip preservation.

**Public exports:** `MarkdownContent`, `MarkdownEditor`. Public subpaths: `@taskmigo/ui/Markdown`.

Shadcn Component: Button, Textarea.

## Visual anatomy

![Conceptual anatomy showing mode controls, label and character count, editable/read-only document, table and code controls, source mode.](assets/anatomy.svg)

## Dimensions and layout

![Editor fills its parent; document minimum height is 160px and sticky header offset is 60px small / 56px medium and wider. The figure is illustrative and not to scale.](assets/dimensions.svg)

Editor fills its parent; document minimum height is 160px. Header sticky offset is 60px on small viewports and 56px at medium and larger. Controls wrap on narrow layouts; wide tables can scroll. These source values do not replace approved visual references.

The visual system uses the shared semantic colors, type and spacing rules in [DESIGN.md](../../../../DESIGN.md).

## State and interaction

MarkdownEditor value and onChange are controlled by the caller; mode and blocked-switch feedback are local. Switching to visual mode is refused when source cannot round-trip without loss. MarkdownContent is read-only. Keyboard operation uses editor shortcuts plus named mode buttons.

## Accessibility

Keyboard support: Tab reaches mode controls and the editor. Enter/Space activates mode buttons. In the editor, standard text navigation applies; documented editing shortcuts and slash commands are available. Source that cannot round-trip blocks Visual mode and keeps focus available for recovery. Announce the editor label and required marker; show blocked mode changes accessibly.

## Props

| Prop                    | Type / values             | Default      | Description                                |
| ----------------------- | ------------------------- | ------------ | ------------------------------------------ |
| MarkdownContent `value` | string                    | **Required** | Controlled source rendered read-only.      |
| MarkdownEditor `value`  | string                    | **Required** | Current Markdown source.                   |
| `onChange`              | `(value: string) => void` | **Required** | Reports serialized source edits.           |
| `label`                 | string                    | **Required** | Accessible editor label.                   |
| `required`              | boolean                   | `false`      | Adds required marker to the visible label. |

## Architecture and state ownership

![Document owner owns Markdown source. MarkdownEditor owns onChange(source). Lexical owns document, mode, editor selection.](assets/architecture.svg)

The caller owns Markdown source and persists updates received through `onChange`. Lexical owns the visual editor document state while editing; source mode stays controlled by the same value contract. Mode and blocked-switch feedback are local interaction state. Read-only MarkdownContent owns no editable state.

## Acceptance criteria

- `MarkdownContent` is read-only; `MarkdownEditor` reports serialized edits through `onChange`.
- Unsupported source remains intact in source mode; a lossy switch to visual mode is refused.
- Mode controls have accessible names and selected state; character count reflects current text.
- Source that cannot round-trip through visual mode remains available in Markdown mode.
