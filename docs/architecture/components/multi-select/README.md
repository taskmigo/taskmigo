---
type: Architecture
title: "MultiSelect"
description: "Reusable public contract for MultiSelect."
tags:
  - ui
  - component
  - architecture
---

# MultiSelect

Select multiple values from a searchable option list while keeping selected values visible in the trigger.

**Public exports:** `MultiSelect` (and its `MultiSelectOption` type). Public subpaths: `@taskmigo/ui/MultiSelect`.

Base UI Component: Combobox.

## Visual anatomy

![Conceptual anatomy showing trigger and selected labels, search field, option list, empty/selection feedback.](assets/anatomy.svg)

## Dimensions and layout

![Field minimum is 36px, coarse 44px; chips 24px/coarse 32px; options 36px/coarse 44px; list max 288px. The figure is illustrative and not to scale.](assets/dimensions.svg)

Field minimum height is 36px and 44px for coarse pointers. Chips have 24px minimum height and 32px for coarse pointers. Options have 36px minimum height and 44px for coarse pointers; the scrolling list is capped at 288px.

The visual system uses the shared semantic colors, type and spacing rules in [DESIGN.md](../../../../DESIGN.md).

## State and interaction

Caller owns selected values and option data. Search text and popup visibility are local interaction state. Selection changes emit the next value set. Provide a label, announce result count/empty state and support keyboard selection and dismissal.

## Accessibility

Keyboard support: Tab enters the combobox; typing filters options; arrow keys move the active option; Enter selects; Escape closes without clearing selected values; Backspace may remove the last chip when the query is empty. Each remove button has a name. Announce selected and disabled state and provide an accessible field name.

## Props

| Prop          | Type / values                                 | Default      | Description                                    |
| ------------- | --------------------------------------------- | ------------ | ---------------------------------------------- |
| `id`          | string                                        | —            | Id for the editable combobox input.            |
| `options`     | readonly `{ value: string; label: string }[]` | **Required** | Available choices.                             |
| `value`       | readonly string[]                             | **Required** | Controlled selected values in selection order. |
| `onChange`    | `(value: string[]) => void`                   | **Required** | Receives the next selected value list.         |
| `placeholder` | string                                        | —            | Input hint when no choice is selected.         |
| `required`    | boolean                                       | `false`      | Marks the selection required.                  |
| `disabled`    | boolean                                       | `false`      | Disables interaction.                          |

## Architecture and state ownership

![Form / feature owner owns options + selected list. MultiSelect owns onChange(list). Base UI Combobox owns query, highlight, popup.](assets/architecture.svg)

The caller owns the selected value list and option collection. Combobox owns transient query, highlight and popup state. Escape closes the popup without committing a deselection; each chosen value is emitted in selection order.

## Acceptance criteria

- Selection values are unique and emitted in order of selection; removing a chip emits the remaining values.
- Escape closes the options without clearing existing selection.
- The input, selected chips, remove controls and options expose names and selected/disabled state.
