---
type: Architecture
title: "StatusScreen"
description: "Reusable public contract for StatusScreen."
tags:
  - ui
  - component
  - architecture
---

# StatusScreen

Present a blocking status message with optional explanatory content and an action supplied by the caller.

**Public exports:** `StatusScreen` (with helper `statusScreenHeld`). Public subpaths: `@taskmigo/ui/StatusScreen`.

## Visual anatomy

![Conceptual anatomy showing status icon, heading and explanation, optional action region.](assets/anatomy.svg)

## Dimensions and layout

![Fixed viewport overlay with zero inset; status text clamps from 1.25rem to 2.125rem. The figure is illustrative and not to scale.](assets/dimensions.svg)

Covers the viewport with fixed positioning and zero inset. Status text uses a fluid clamp from 1.25rem to 2.125rem. Optional actions retain their own visible control bounds.

The visual system uses the shared semantic colors, type and spacing rules in [DESIGN.md](../../../../DESIGN.md).

## State and interaction

Caller owns which status is shown and action behavior. StatusScreen does not perform retries or navigation. Use a meaningful heading and keep action keyboard operable.

## Accessibility

Keyboard support: The status overlay itself is not focusable. While active, its owner makes background content inert. A progress message exposes `role=status` with polite announcement; a failure message exposes `role=alert`. Optional child actions remain keyboard operable and must have accessible names. On exit, `aria-hidden` is applied before the owner removes the overlay.

## Props

| Prop               | Type / values                            | Default      | Description                                                            |
| ------------------ | ---------------------------------------- | ------------ | ---------------------------------------------------------------------- |
| `status`           | string                                   | **Required** | Message shown and announced.                                           |
| `tone`             | `progress` or `failure`                  | `progress`   | Progress is politely announced; failure uses alert semantics.          |
| `leaving`          | boolean                                  | `false`      | Starts exit animation and hides the overlay from assistive technology. |
| `onLeft`           | `() => void`                             | —            | Called after exit animation ends.                                      |
| `children`         | ReactNode                                | —            | Optional action content.                                               |
| `ref`              | `Ref<HTMLDivElement>`                    | —            | Ref for the overlay element.                                           |
| `statusScreenHeld` | `(screen: HTMLElement) => Promise<void>` | —            | Resolves after the named hold animation ends or is interrupted.        |

## Architecture and state ownership

![Application owner owns active / leaving. StatusScreen owns onLeft callback. Browser / CSS owns animation and announcement.](assets/architecture.svg)

The application owner decides when to show the fixed overlay, makes the covered page inert and blurs it. StatusScreen reports completion of its leave animation through `onLeft`; it does not start work, retry, navigate or remove itself.

## Acceptance criteria

- Progress status text is announced politely; failure text is announced immediately.
- When `leaving` is true, the overlay becomes hidden from assistive technology and `onLeft` fires after its exit animation.
- The owning composition makes covered page content inert until the overlay is removed.
