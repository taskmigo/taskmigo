---
type: Architecture
title: "SearchSelect"
description: "Reusable public contract for SearchSelect."
tags:
  - ui
  - component
  - architecture
---

# SearchSelect

Choose one option from a searchable list, with the owner controlling the selected value.

**Public exports:** `SearchSelect` (and its `SearchSelectOption` type). Public subpaths: `@taskmigo/ui/SearchSelect`.

Base UI Component: Combobox.

## Visual anatomy

![Conceptual anatomy showing selected trigger value, search input, filtered options, empty state.](assets/anatomy.svg)

## Dimensions and layout

![Trigger minimum is 36px, coarse 44px; popup max height is the lesser of 24rem and available height; offset 4px. The figure is illustrative and not to scale.](assets/dimensions.svg)

Trigger follows its parent width. Its minimum height is 36px and 44px for coarse pointers. The anchored popup is limited to the lesser of 24rem and available height; its option list scrolls. Popup width follows its anchor and is limited by available width; side offset is 4px. Options have 36px minimum height and 44px for coarse pointers.

The visual system uses the shared semantic colors, type and spacing rules in [DESIGN.md](../../../../DESIGN.md).

## State and interaction

Parent owns selected value and options; query and open/focus state are local. Selection reports one option or the component’s empty value. Keyboard navigation and typeahead use the composite list behavior; accessible name and selected state are required.

## Accessibility

Keyboard support: Tab focuses the trigger; printable typing opens search and focuses the query; arrow keys move options; Enter selects; Escape closes and clears the transient query. Focus returns to the trigger. The caller provides the visible trigger name and the component requires `searchLabel` for the query input.

## Props

| Prop            | Type / values                                                  | Default      | Description                                                                                                |
| --------------- | -------------------------------------------------------------- | ------------ | ---------------------------------------------------------------------------------------------------------- |
| `id`            | string                                                         | —            | Id for the trigger.                                                                                        |
| `value`         | string or undefined                                            | **Required** | Controlled selected option value.                                                                          |
| `children`      | ReactNode                                                      | **Required** | Closed trigger label/content.                                                                              |
| `options`       | readonly `Option[]`, where `Option extends SearchSelectOption` | **Required** | Available options; each has string `value` and `label`, with optional additional fields read by `matches`. |
| `matches`       | `(option, search) => boolean`                                  | **Required** | Determines whether an option matches the query.                                                            |
| `searchLabel`   | string                                                         | **Required** | Accessible name for the search field.                                                                      |
| `notice`        | ReactNode                                                      | —            | Replaces options while loading or unavailable.                                                             |
| `disabled`      | boolean                                                        | `false`      | Disables selection.                                                                                        |
| `onOpenChange`  | `(open: boolean) => void`                                      | —            | Reports popup state.                                                                                       |
| `onValueChange` | `(value: string) => void`                                      | **Required** | Reports selected value.                                                                                    |

## Architecture and state ownership

![Feature owner owns options + selected key. SearchSelect owns onValueChange(key). Base UI Combobox owns query, highlight, popup.](assets/architecture.svg)

The caller owns the selected option and available records. SearchSelect owns only popup and transient search text; closing clears that text. `matches` determines filtering, and selection returns the chosen string value to the caller.

## Acceptance criteria

- A selected value is shown in the closed trigger and selection changes reach the owner.
- Search applies `matches`; closing resets transient query text.
- Typing opens the popup without accidentally selecting an unseen option; Escape closes and restores trigger focus.
