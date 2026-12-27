---
type: Architecture
title: "Alerts and alert dialogs"
description: "Reusable public contract for Alerts and alert dialogs."
tags:
  - ui
  - component
  - architecture
---

# Alerts and alert dialogs

Present a message inline or require a deliberate response to a blocking decision.

**Public exports:** `Alert`, `AlertDescription`, `AlertTitle`, `AlertDialog`, `AlertDialogAction`, `AlertDialogCancel`, `AlertDialogDescription`, `AlertDialogFooter`, `AlertDialogHeader`, `AlertDialogTitle`, `AlertDialogTrigger`. Public subpaths: `@taskmigo/ui/Alert`, `@taskmigo/ui/AlertDialog`.

Shadcn Component: Alert, AlertDialog.

## Visual anatomy

![Conceptual anatomy showing alert surface, role and variant; title and description, alertdialog overlay, title, explanation, cancel and action.](assets/anatomy.svg)

## Dimensions and layout

![Alert uses 16px horizontal and 12px vertical padding, an 8px radius and 14px text; dialog size follows content and available viewport. The figure is illustrative and not to scale.](assets/dimensions.svg)

Alert fills its parent width with 16px horizontal and 12px vertical padding, 8px radius and 14px text. AlertDialog content follows its content and available viewport; no fixed width is specified.

The visual system uses the shared semantic colors, type and spacing rules in [DESIGN.md](../../../../DESIGN.md).

## State and interaction

Alert is informational and does not own dismissal. AlertDialog owns modal open state through its trigger/controller and returns focus on close. Keyboard behavior follows the dialog primitive; Escape/cancel dismisses when allowed.

## Accessibility

Keyboard support: Alert has no focus movement by itself and announces its content with `role=alert`. AlertDialog follows modal dialog keyboard behavior: focus enters the dialog, Tab/Shift+Tab stay within it, Escape dismisses when allowed and close returns focus to the trigger. The title and description name the dialog; disabled actions cannot activate.

## Props

| Prop                   | Type / values                                         | Default           | Description                                                                                 |
| ---------------------- | ----------------------------------------------------- | ----------------- | ------------------------------------------------------------------------------------------- |
| Alert `variant`        | `default`, `destructive`                              | `default`         | Selects semantic alert styling; Alert uses `role=alert`.                                    |
| `children`             | ReactNode                                             | —                 | Alert contents.                                                                             |
| AlertDialog root       | `open`, `defaultOpen`, `onOpenChange`, `children`     | Primitive default | Controlled or uncontrolled modal state.                                                     |
| AlertDialogAction      | Button props                                          | —                 | Confirms the decision.                                                                      |
| AlertDialogCancel      | Button props                                          | —                 | Dismisses without confirming.                                                               |
| **Other native props** | Native div/button props as declared by each primitive | Native defaults   | Individual props include `id`, `className`, `aria-*`, `data-*` and focus/activation events. |

## Architecture and state ownership

![The caller owns confirmation action and result; ConfirmDialog owns pending and error state; AlertDialog primitive owns open and focus lifecycle.](assets/architecture.svg)

The inline Alert is presentational and always exposes its content as an alert. AlertDialog root state is either controlled by its owner or held by the primitive; `useDialogs` owns one opened dialog at a time, while the invoking component owns the result and subsequent work. ConfirmDialog owns only its pending/error phase through DialogControl.

## Acceptance criteria

- Alert content is announced as an alert and includes text for any color-coded status.
- AlertDialog has a programmatic title and description, contained keyboard focus and trigger focus restoration on close.
- Cancel and confirm remain separately named and disabled while async confirmation is pending.
