---
type: Architecture
title: "Dialog and popover components"
description: "Reusable public contract for dialog and popover components."
tags:
  - ui
  - component
  - architecture
---

# Dialog and popover components

Show anchored content, modal workflows or side panels while preserving focus and an explicit close path.

**Public exports:** `Dialog`, `DialogClose`, `DialogDescription`, `DialogFooter`, `DialogHeader`, `DialogTitle`, `DialogTrigger`, `DialogContent`, `AlertDialog`, `AlertDialogAction`, `AlertDialogCancel`, `AlertDialogDescription`, `AlertDialogFooter`, `AlertDialogHeader`, `AlertDialogTitle`, `AlertDialogTrigger`, `Sheet`, `SheetDescription`, `SheetFooter`, `SheetHeader`, `SheetTitle`, `SheetTrigger`, `SheetContent`, `Popover`, `PopoverContent`, `PopoverTrigger`, `Dialogs`, `DialogOutlet`, `DialogProvider`, `DialogScope`, `useDialogs`. Public subpaths: `@taskmigo/ui/Dialog`, `@taskmigo/ui/Dialogs`, `@taskmigo/ui/Popover`, `@taskmigo/ui/Sheet`.

Shadcn Component: Dialog, AlertDialog, Sheet, Popover.

## Visual anatomy

![Conceptual anatomy showing trigger and anchor, overlay surface, title and description, actions / content.](assets/anatomy.svg)

## Dimensions and layout

![Popover is anchor-constrained; Sheet workspace size is full width on compact screens and capped at 780px at sm and wider. The figure is illustrative and not to scale.](assets/dimensions.svg)

Dialog content adapts to viewport availability; Popover is anchored and collision-aware. `SheetContent` `workspace` is full-width on compact screens and, on its right side at `sm` and wider, has a 780px maximum width. Other dimensions follow the primitive and caller content.

The visual system uses the shared semantic colors, type and spacing rules in [DESIGN.md](../../../../DESIGN.md).

## State and interaction

useDialogs owns its open dialog lifecycle; each caller owns its result handling. A dialog run operation owns pending/error state until settled. Escape, focus containment and focus return follow the selected modal primitive. Popover supports Escape and trigger return.

## Accessibility

Keyboard support: Enter/Space opens a focused trigger. Modal dialogs keep Tab/Shift+Tab within the dialog, Escape dismisses when allowed, and closing returns focus to the invoker. Popover Escape closes and restores trigger focus. Give each dialog a title and description; expose pending and failure feedback. Verify focus order, contrast and target size; this specification does not claim conformance.

## Props

| Prop                                          | Type / values                                                                                                   | Default           | Description                                                                                         |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------------------- | ----------------- | --------------------------------------------------------------------------------------------------- |
| Dialog / AlertDialog / Sheet / Popover `open` | boolean                                                                                                         | —                 | Controlled open state.                                                                              |
| `defaultOpen`                                 | boolean                                                                                                         | Primitive default | Initial uncontrolled state.                                                                         |
| `onOpenChange`                                | `(open: boolean) => void`                                                                                       | —                 | Reports open-state changes.                                                                         |
| `children`                                    | ReactNode                                                                                                       | —                 | Trigger and content composition.                                                                    |
| `useDialogs().open`                           | dialog component and props                                                                                      | —                 | Opens one component dialog and resolves its close value or `undefined` on dismissal.                |
| `useDialogs().confirm`                        | Confirmation                                                                                                    | —                 | Resolves true/false; optional async confirmation waits, then closes on success or displays failure. |
| Confirmation                                  | required `title`, `description`, `confirmLabel`, `cancelLabel`; optional `onConfirm`, `pendingLabel`, `failure` | —                 | Async work options are used together.                                                               |
| **Other native props**                        | Primitive-specific props                                                                                        | Native defaults   | Individual attributes/events supported by the selected public primitive.                            |

## Architecture and state ownership

![Invoker / Dialogs provider owns open request + close result. Dialog / Sheet / Popover owns props + close result. Overlay primitive owns focus trap / dismissal.](assets/architecture.svg)

Dialog, AlertDialog, Sheet and Popover roots own only their open lifecycle when uncontrolled; callers may control it through value and change props. The Dialogs provider owns the open dialog queue and resolves the opener’s promise with the close value or dismissal. A running dialog action owns pending/error state until it settles.

## Acceptance criteria

- Modal open state is announced with its title and description; focus enters, remains within and returns to the invoker on close.
- Escape closes dismissible overlays; alert dialog cancel and confirm actions remain independently operable.
- Async confirmation blocks duplicate actions, closes on success and retains a readable failure on rejection.
