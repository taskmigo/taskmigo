---
type: Architecture
title: "CodeEditor"
description: "Reusable public contract for CodeEditor."
tags:
  - ui
  - component
  - architecture
---

# CodeEditor

Edit source text with syntax-aware editing and optional language configuration.

**Public exports:** `CodeEditor`. Public subpaths: `@taskmigo/ui/CodeEditor`.

## Visual anatomy

![Conceptual anatomy showing editor surface, gutter and code text, selection/caret, optional diagnostics.](assets/anatomy.svg)

## Dimensions and layout

![CodeEditor fills caller-provided width and height; no fixed component dimensions are specified. The figure is illustrative and not to scale.](assets/dimensions.svg)

Fills the caller-provided width and height; these are not fixed by CodeEditor. Source, completion and diagnostics remain inside the editor’s scrolling region.

The visual system uses the shared semantic colors, type and spacing rules in [DESIGN.md](../../../../DESIGN.md).

## State and interaction

Caller owns source value and receives edits. Editor engine owns caret, selection and view state. Keyboard editing shortcuts follow the editor and platform conventions; ensure an accessible label and visible focus. CodeMirror is the one editable text surface; no separate assistive-technology fallback is part of the public contract.

## Accessibility

Keyboard support: The editor is a text editing surface. Tab/Shift+Tab enter and leave according to its configured editor behavior; standard text navigation and editing keys apply. Escape dismisses completion UI when open; arrow keys navigate completion candidates. `labelledBy` and `describedBy` are required and map to the editor’s accessible name and description. Expose invalid state and diagnostics without relying on color alone.

## Props

| Prop                                                                             | Type / values                                                                                                                                               | Default      | Description                                                              |
| -------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ | ------------------------------------------------------------------------ |
| `value`                                                                          | string                                                                                                                                                      | **Required** | Controlled source text.                                                  |
| `cursor`                                                                         | number                                                                                                                                                      | **Required** | Current source cursor position.                                          |
| `labelledBy`, `describedBy`                                                      | string                                                                                                                                                      | **Required** | Element ids supplying accessible name and description.                   |
| `maxLength`                                                                      | number                                                                                                                                                      | **Required** | Maximum accepted source length.                                          |
| `highlight`                                                                      | `(source: string) => readonly HighlightToken[]`                                                                                                             | **Required** | Returns ordered text tokens; token values must reproduce source exactly. |
| `complete`                                                                       | `(source, cursor, signal: AbortSignal) => Promise<Completion[]>`; completion has label, detail, insertText, start, end and optional section/caret/isCurrent | **Required** | Supplies completion candidates for source and cursor.                    |
| `onChange`                                                                       | `(source: string, cursor: number) => void`                                                                                                                  | **Required** | Reports edits and resulting cursor.                                      |
| `invalid`, `placeholder`, `diagnostics`, `hints`, `multiline`, `completionScope` | boolean/string/Diagnostic[]/`{ at, text }[]`/object                                                                                                         | —            | Optional validation, presentation and completion configuration.          |

## Architecture and state ownership

![Source owner owns text + cursor. CodeEditor owns onChange(text,cursor). CodeMirror owns selection, viewport, completions.](assets/architecture.svg)

The caller owns source text and cursor position and receives both on each edit. CodeMirror owns selection, viewport and completion UI. Highlighting and completion are supplied as pure/injected callbacks; diagnostics and hints are input annotations, not editor-owned validation.

## Acceptance criteria

- Every `onChange` reports source text and cursor; externally supplied values and cursor are reflected.
- Highlight tokens reproduce the source exactly or the editor falls back to unhighlighted text.
- Completion requests receive an AbortSignal and report named candidates; invalid and diagnostic states are not conveyed by color alone.
- The CodeMirror editable surface is named through `labelledBy` and described through `describedBy`; no duplicate hidden editor is rendered.
