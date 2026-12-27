---
type: Architecture
title: "TaskmigoBrand"
description: "Reusable public contract for TaskmigoBrand."
tags:
  - ui
  - component
  - architecture
---

# TaskmigoBrand

Render the shared Taskmigo wordmark with its decorative mark hidden from assistive technology.

**Public exports:** `TaskmigoBrand`. Public subpaths: `@taskmigo/ui/TaskmigoBrand`.

## Visual anatomy

![Conceptual anatomy showing decorative mark, brand name.](assets/anatomy.svg)

## Dimensions and layout

![Wordmark blueprint: 36px square mark, 20px brand text and 10px gap; width follows text.](assets/dimensions.svg)

Intrinsic inline content: 36px mark, 20px text, 10px gap. These are source-defined dimensions and not an approved baseline.

The visual system uses the shared semantic colors, type and spacing rules in [DESIGN.md](../../../../DESIGN.md).

## State and interaction

No interaction or state. The visible wordmark supplies the name; the mark is aria-hidden. Contrast follows the current primary theme tokens.

## Accessibility

Keyboard support: Not applicable; the wordmark is not interactive. The text “Taskmigo” supplies its visible name; the decorative mark is hidden from assistive technology.

## Props

| Prop  | Type / values | Default | Description                  |
| ----- | ------------- | ------- | ---------------------------- |
| Props | none          | —       | Renders the shared wordmark. |

## Architecture and state ownership

![No state owner owns stateless content. TaskmigoBrand owns static mark + text. Browser / accessibility tree owns announced wordmark.](assets/architecture.svg)

TaskmigoBrand is a stateless inline wordmark. The decorative SVG mark has no accessible name; visible brand text is the only announced identity.

## Acceptance criteria

- Public exports retain the documented native or controlled contract and expose no feature-specific business behavior.
- State has one owner; controlled updates report through the documented callback and do not silently persist.
- Focus, accessible naming, disabled behavior and responsive layout remain usable at the host-provided size.
