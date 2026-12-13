---
type: Architecture
title: "MarkdownEditor component specification"
description: "Controlled Markdown editing, contextual commands and mode safety."
tags:
  - ui
  - component
  - architecture
---

# MarkdownEditor

## Overview

Use MarkdownEditor to edit a Markdown document through a visual editing surface or its raw source. The consumer owns the document value and any persistence. Visual editing is available only when the source can round-trip without changes.

**Shadcn Component:** Button, Textarea, Input, Popover, PopoverContent, PopoverTrigger, PopoverTitle

## Visual anatomy

![MarkdownEditor anatomy: label and character count, mutually exclusive mode controls, editing surface and conditional contextual commands.](assets/anatomy.svg)

## Dimensions and layout

![MarkdownEditor blueprint: fluid shell, 160px minimum editor body, 60px or 56px sticky header offset, 16px or 20px padding and compact 44px mode controls.](assets/dimensions.svg)

The [design system](../../../../DESIGN.md) owns shared tokens and input sizing. The header remains available during document scrolling; the consumer owns the surrounding layout.

## Color specification

![MarkdownEditor color mapping: annotated regions and applicable states point to their semantic CSS variables or runtime color sources.](assets/colors.svg)

See [Default Theme Tokens](../../../../DESIGN.md#default-theme-tokens) for shared Light and Dark values. Mode and command buttons follow [Button](../button/README.md#color-specification).

## Interaction

- Visual mode displays an empty-document prompt to type slash for commands. Slash commands are available only in eligible paragraph contexts, not during input composition.
- Selecting text exposes contextual formatting and an optional searchable block-command menu. The editor restores the relevant selection and focus when applying a command.
- Block commands include text, headings 1–6, bulleted and numbered lists, quote and code block. Inline commands include bold, italic, strikethrough and inline code. Contextual actions include adding, duplicating, removing and moving blocks, plus undo and redo. Availability depends on the selection and block; code-block insertion requires an empty paragraph.
- Markdown mode edits the raw source. Switching to Visual must not alter unsupported source. A blocked transition retains Markdown mode and reports the reason; switching back to Markdown clears the message.

The character count counts Unicode code points, not bytes. The required marker conveys the consumer's intent; the consumer owns validation and submission.

## Accessibility

**Keyboard navigation:** Supported. Tab and Shift+Tab reach the mode controls and editing surface; Enter or Space activates a focused mode button. Mode controls expose accessible names and pressed state, including when compact labels are hidden. The editor has an accessible label. Slash results support arrow-key selection and keyboard confirmation or dismissal through the editing interaction. Keep focus visible, avoid trapping focus in transient menus, and restore editing focus after applying a selection command. Announce a blocked mode transition as status feedback. Preserve actual 44px compact and coarse-pointer mode controls.

**Standards:** [WCAG 2.2](https://www.w3.org/TR/WCAG22/).

## Props

| Prop                  | Type / values               | Default | Description                                                    |
| --------------------- | --------------------------- | ------- | -------------------------------------------------------------- |
| `value` (required)    | string                      | —       | Consumer-owned Markdown source.                                |
| `onChange` (required) | Function receiving a string | —       | Receives edited Markdown source.                               |
| `label` (required)    | string                      | —       | Visible and accessible editor label.                           |
| `required`            | boolean                     | `false` | Indicates the field is required; the consumer owns validation. |

## Architecture

The consumer owns Markdown value and persistence. MarkdownEditor owns the mode and blocked-transition feedback. The visual editing engine owns document selection, history and transient command interaction; the raw editing surface emits native text changes. Both editing modes publish Markdown to the same consumer. The shared command capability boundary limits contextual actions to supported transformations.

```mermaid
flowchart TD
    Consumer["Consumer: Markdown value and validation"] --> Editor["MarkdownEditor: mode and feedback"]
    Editor --> Visual["Visual editing: selection and history"]
    Editor --> Raw["Raw Markdown editing"]
    Visual --> Commands["Contextual commands"]
    Visual --> Consumer
    Raw --> Consumer
```

## Acceptance criteria

- Exactly one editing mode is active and its pressed state is exposed.
- Unsupported source remains unchanged when Visual conversion is blocked.
- Editing in either mode emits Markdown; the character count reflects the consumer value.
- Contextual commands respect selection and conversion constraints and return focus to editing.
- Compact and coarse-pointer controls remain usable; the sticky header retains mode access.
