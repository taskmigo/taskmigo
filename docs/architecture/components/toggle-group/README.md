---
type: Architecture
title: "ToggleGroup"
description: "Reusable public contract for ToggleGroup."
tags:
  - ui
  - component
  - architecture
---

# ToggleGroup

Let a user choose exactly one related option from a segmented composite control.

**Public exports:** `ToggleGroup`, `ToggleGroupItem`. Public subpaths: `@taskmigo/ui/ToggleGroup`.

## Visual anatomy

![Conceptual anatomy showing group label, option controls, selected and disabled state.](assets/anatomy.svg)

## Dimensions and layout

![Group fills its parent; items have 28px minimum height and 44px for coarse pointers, with 4px gap and padding. The figure is illustrative and not to scale.](assets/dimensions.svg)

The group fills its parent width, with 4px internal padding and a 4px item gap. Items have 28px minimum height and 44px for coarse pointers. Group radius is 8px; item radius is 6px.

The visual system uses the shared semantic colors, type and spacing rules in [DESIGN.md](../../../../DESIGN.md).

## State and interaction

Selection is controlled by the required single string `value` and `onValueChange`; exactly one item stays pressed. The wrapper does not expose Base UI multiple selection. Keyboard focus and arrow navigation follow the primitive composite behavior; expose an accessible group name.

## Accessibility

Keyboard support: Tab enters the single-choice group; arrow keys move focus and selection between enabled items. Enter/Space activates the focused item. Disabled items do not activate; focus remains visible. Give the group an accessible name and expose each item’s pressed state.

## Props

| Prop                                                | Type / values                                                                           | Default            | Description                                                                 |
| --------------------------------------------------- | --------------------------------------------------------------------------------------- | ------------------ | --------------------------------------------------------------------------- |
| `value`                                             | string                                                                                  | **Required**       | Controlled selected item; exactly one remains pressed.                      |
| `onValueChange`                                     | `(value: string) => void`                                                               | **Required**       | Receives selected item changes.                                             |
| `ToggleGroupItem` `value`                           | string                                                                                  | **Required**       | Stable item value.                                                          |
| `disabled`                                          | boolean                                                                                 | primitive default  | Disables group or item as supported by the primitive.                       |
| `disabled`, `orientation`, `loopFocus`, `className` | Base UI ToggleGroup root props except `multiple`, `value`, `onValueChange`, `className` | Primitive defaults | Additional group behavior. `className` is accepted by the Taskmigo wrapper. |
| **Other native props**                              | Base UI toggle/group props                                                              | Native defaults    | Individual attributes and events accepted by the corresponding primitive.   |

## Architecture and state ownership

![Selection owner owns single string value. ToggleGroup owns onValueChange. Base UI ToggleGroup owns focus and key movement.](assets/architecture.svg)

The caller owns the required selected string and receives changes through `onValueChange`. The group is single-choice; its items do not retain independent selection state. Disabled status is supplied by the group or item owner.

## Acceptance criteria

- Exactly one enabled item is pressed and its visible styling matches its reported state.
- Arrow-key navigation reaches each enabled item and disabled items cannot become selected.
- The group fills its parent; each item is at least 28px high and at least 44px high for coarse pointers.
