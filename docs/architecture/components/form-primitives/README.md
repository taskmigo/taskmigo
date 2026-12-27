---
type: Architecture
title: "Form primitives"
description: "Reusable public contract for form primitives."
tags:
  - ui
  - component
  - architecture
---

# Form primitives

Provide native data-entry controls and the shared select composite without owning form submission or business validation.

**Public exports:** `Input`, `Textarea`, `Label`, `Checkbox`, `Switch`, `Select`, `SelectItem`, `SelectTrigger`, `SelectValue`, `SelectContent`. Public subpaths: `@taskmigo/ui/Input`, `@taskmigo/ui/Textarea`, `@taskmigo/ui/Label`, `@taskmigo/ui/Checkbox`, `@taskmigo/ui/Switch`, `@taskmigo/ui/Select`.

Shadcn Component: Input, Textarea, Label, Checkbox, Select. Switch is a Taskmigo composition over Base UI.

## Visual anatomy

![Conceptual anatomy showing label relationship, input or multiline value, checkbox/switch state, select trigger and popup options.](assets/anatomy.svg)

## Dimensions and layout

![FormInput and FormSelectTrigger are 36px high with 44px coarse-pointer minimum; Switch has 44px visible bounds. The figure is illustrative and not to scale.](assets/dimensions.svg)

FormInput and FormSelectTrigger are 36px high with a 44px coarse-pointer minimum. The Switch visible interactive boundary is 44 × 44px. Form inputs use the shared 36px fine-pointer height and 44px coarse-pointer minimum from DESIGN.md. Checkbox visibility and target sizing follow the approved labeled-row composition in DESIGN.md.

The visual system uses the shared semantic colors, type and spacing rules in [DESIGN.md](../../../../DESIGN.md).

## State and interaction

Field values are controlled by the parent or native form. Checkbox, Switch and Select can use their primitive controlled or default state contracts. Keyboard behavior follows native controls or the select composite; labels and error descriptions must be programmatically associated.

## Accessibility

Keyboard support: Tab/Shift+Tab move among enabled controls. Checkbox and Switch toggle with Space. Select opens with Enter or Space, uses arrow keys to move through options, Enter to select and Escape to dismiss. Focus returns to the trigger. Associate labels and errors with their control; expose checked, selected, disabled and invalid state. Verify contrast and touch sizing against the owning design mapping; this specification does not claim conformance.

## Props

| Prop                        | Type / values                                                                                                                     | Default                              | Description                                                                                                                        |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------- |
| `Input`                     | Native input props (`type`, `value`, `defaultValue`, `onChange`, `disabled`, `required`, `readOnly`, `aria-*`, etc.)              | Native defaults                      | Single-line input; caller owns form state and validation.                                                                          |
| `Textarea`                  | Native textarea props (`value`, `defaultValue`, `onChange`, `disabled`, `required`, `readOnly`, `rows`, etc.)                     | Native defaults                      | Multiline text input.                                                                                                              |
| `Label`                     | Native label props including `htmlFor`                                                                                            | Native defaults                      | Associates visible label text with a control.                                                                                      |
| `Checkbox`                  | Base UI root props (`checked`, `defaultChecked`, `onCheckedChange`, `disabled`, `name`, `value`, `required`)                      | Primitive defaults                   | Controlled or uncontrolled boolean input.                                                                                          |
| `Switch`                    | Base UI switch root props including `checked`, `defaultChecked`, `onCheckedChange`, `disabled`, `name`, `value`, `required`       | Primitive defaults                   | Controlled or uncontrolled boolean setting.                                                                                        |
| `Select` root               | Base UI Select root props including `value`, `defaultValue`, `onValueChange`, `items`, `name`, `required`, `disabled`, `children` | Primitive defaults                   | Controlled or uncontrolled selection.                                                                                              |
| `SelectItem`                | Base UI Item props; `value` uses the Select value type                                                                            | **Required** `value`                 | Option item; visible option text is supplied through children.                                                                     |
| `SelectTrigger` `size`      | `sm` or `default`                                                                                                                 | `default`                            | Primitive trigger size.                                                                                                            |
| `SelectContent` positioning | `side`, `sideOffset`, `align`, `alignOffset`, `alignItemWithTrigger`                                                              | `bottom`, `4`, `center`, `0`, `true` | Controls popup placement; also accepts popup props.                                                                                |
| **Other native props**      | Individual native props/events declared for each rendered element                                                                 | Native defaults                      | Examples include `id`, `className`, `aria-*`, `data-*`, and focus/change handlers. They are individual props, not a nested object. |

## Architecture and state ownership

![Form owner owns value + validation. Input / Select / Switch owns change events. Native / Base UI owns focus, popup, selection.](assets/architecture.svg)

Input, Textarea, Label, Checkbox, Switch and Select are UI controls. Their enclosing form or feature owns submitted values and validation. Checkbox, Switch and Select can expose controlled or primitive-owned default state; focus, selection and popup positioning remain in the primitive interaction lifecycle.

## Acceptance criteria

- Labels and descriptions are associated with each field; checked/selected/disabled states are exposed to assistive technology.
- Checkbox and Switch toggle with Space; Select supports trigger, option navigation and Escape dismissal.
- Switch interaction bounds are 44 × 44px; FormInput and FormSelectTrigger meet the documented 36px/44px pointer sizing.
