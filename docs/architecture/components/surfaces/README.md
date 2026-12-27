---
type: Architecture
title: "Status and content surfaces"
description: "Reusable public contract for status and content surfaces."
tags:
  - ui
  - component
  - architecture
---

# Status and content surfaces

Present compact status, grouped content, loading placeholders and determinate progress.

**Public exports:** `Badge`, `Card`, `CardContent`, `CardDescription`, `CardHeader`, `CardTitle`, `ContentCard`, `Skeleton`, `Progress`. Public subpaths: `@taskmigo/ui/Badge`, `@taskmigo/ui/Card`, `@taskmigo/ui/ContentCard`, `@taskmigo/ui/Skeleton`, `@taskmigo/ui/Progress`.

Shadcn Component: Badge, Card. Progress uses the Base UI progress primitive; ContentCard is a Taskmigo composition.

## Visual anatomy

![Conceptual anatomy showing semantic status badge, card header and body, content surface, progress track and value, loading placeholder.](assets/anatomy.svg)

## Dimensions and layout

![ContentCard padding is 16px, 24px at md and 32px at lg; Progress track is 6px high and fluid width. The figure is illustrative and not to scale.](assets/dimensions.svg)

ContentCard padding is 16px at base, 24px at `md`, and 32px at `lg`. Progress track is 6px high and fills its parent width. Other surfaces size to content and caller layout.

The visual system uses the shared semantic colors, type and spacing rules in [DESIGN.md](../../../../DESIGN.md).

## State and interaction

These are presentational. Progress value and accessible name are supplied by the caller. Skeleton is decorative and should not replace an announced loading state. Badge color does not communicate status without text or another accessible cue.

## Accessibility

Keyboard support: These surfaces add no keyboard stops. Progress exposes a progressbar role, value and accessible name when determinate; supply an accessible label. Skeleton is decorative and should be hidden from assistive technology while an announced loading status is provided. Badge text must communicate meaning without color alone.

## Props

| Prop                          | Type / values                                                                    | Default         | Description                                                                                    |
| ----------------------------- | -------------------------------------------------------------------------------- | --------------- | ---------------------------------------------------------------------------------------------- |
| Badge `variant`               | `default`, `secondary`, `destructive`, `outline`, `success`, `warning`, `accent` | `default`       | Applies the selected semantic appearance.                                                      |
| Badge / Card parts / Skeleton | Children and native props for the rendered element                               | —               | Present content or shape; Skeleton should be hidden from assistive technology when decorative. |
| ContentCard                   | Section element props                                                            | —               | Section surface with responsive padding.                                                       |
| Progress `value`              | number or undefined                                                              | `undefined`     | Current progress; undefined represents indeterminate progress per primitive semantics.         |
| Progress `max`                | number                                                                           | `100`           | Maximum progress value.                                                                        |
| **Other native props**        | Native props declared by each primitive                                          | Native defaults | Individual `id`, `className`, `aria-*`, `data-*` and event props.                              |

## Architecture and state ownership

![Feature owner owns content, loading, progress. Card / Badge / Progress owns presentational props. Browser / CSS owns layout and rendering.](assets/architecture.svg)

Badge, Card, ContentCard and Skeleton are presentational. The caller owns status text and loading lifecycle. Progress receives its current value from the caller and does not start or complete work itself.

## Acceptance criteria

- ContentCard and Card retain content-driven height and fit their parent without horizontal overflow.
- Progress communicates its value and maximum to assistive technology and has a visible name.
- Loading placeholders do not replace an announced loading status; badge meaning remains understandable without color.
