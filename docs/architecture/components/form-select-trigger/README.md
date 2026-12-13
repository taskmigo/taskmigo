---
type: Architecture
title: "FormSelectTrigger component specification"
description: "Standard workspace trigger for a Select composition."
tags:
  - ui
  - component
  - architecture
---

# FormSelectTrigger

## Overview

Use FormSelectTrigger as the visible trigger for a Select composition in a workspace form. It standardizes sizing and occupies the available field width; the enclosing Select owns selection and popup behavior.

**Shadcn Component:** SelectTrigger, SelectValue, Select

## Visual anatomy

![FormSelectTrigger anatomy: 1. Trigger — opens the associated option list; 2. Value — selected label or placeholder; 3. Chevron — decorative opening indicator; 4. Popup — separate conditional Select surface.](assets/anatomy.svg)

## Dimensions and layout

![FormSelectTrigger dimensions: 36px control height; 44px minimum on coarse pointers; 12px horizontal padding; 8px gap; 6px radius; 14px label; 16px chevron; full available width; Popup positioning belongs to Select; trigger has min-width 0.](assets/dimensions.svg)

Shared semantic tokens and control rules follow the [design system](../../../../DESIGN.md). The diagrams illustrate the contract rather than measured browser geometry.

## Color specification

![FormSelectTrigger color mapping: annotated regions and applicable states point to their semantic CSS variables or runtime color sources.](assets/colors.svg)

See [Default Theme Tokens](../../../../DESIGN.md#default-theme-tokens) for shared Light and Dark values.

## Interaction

The trigger opens the associated Select popup. Selection, required validation and form serialization belong to the root Select. Long labels must not expand the enclosing layout; the trigger is not a separate selected-value store.

## Accessibility

**Keyboard navigation:** Supported. Tab and Shift+Tab reach the trigger; keyboard activation opens the list. Arrow keys navigate available options, Enter confirms and Escape dismisses according to the Select interaction contract. Supply an accessible label, maintain focus visibility and convey expanded, selected, invalid and disabled state. The trigger must remain usable with touch and enlarged text.

**Standards:** [WCAG 2.2](https://www.w3.org/TR/WCAG22/).

## Props

| Prop                              | Type / values                                     | Default   | Description                                                                                                                               |
| --------------------------------- | ------------------------------------------------- | --------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `children`                        | ReactNode                                         | —         | Normally contains the SelectValue region.                                                                                                 |
| `className`                       | string                                            | —         | Additional classes; preserve control sizing.                                                                                              |
| `disabled`                        | boolean                                           | Inherited | Disables trigger interaction when supplied or inherited from the root.                                                                    |
| **Other inherited trigger props** | SelectTrigger props except `size` and `className` | Inherited | Accepted directly, including `id`, accessible naming attributes and render/event props. The public wrapper does not expose a size option. |

## Architecture

Consumer → Select root (value, open state and options) → FormSelectTrigger (standard visible control). Select owns popup and focus behavior; the trigger supplies layout and forwards its supported props.

## Acceptance criteria

- The trigger uses the shared 36px/44px form size and fits a constrained grid.
- A selected value is represented without duplicating root state.
- Keyboard, pointer and touch interaction follow the Select contract.
