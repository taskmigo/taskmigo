---
type: Architecture
title: "Appearance colors and ColorPicker"
description: "Reusable public contract for appearance colors and ColorPicker."
tags:
  - ui
  - component
  - architecture
---

# Appearance color and color picker

Let a caller edit a validated appearance color draft and map a stored color onto semantic surface variables.

**Public component:** `ColorPicker`. Companion APIs `DEFAULT_APPEARANCE_COLOR`, `appearanceColorStyle` and `isAppearanceColor` share its value contract. Public subpaths: `@taskmigo/ui/AppearanceColor`, `@taskmigo/ui/ColorPicker`.

Shadcn Component: Popover, Button, Label, Input.

## Visual anatomy

![Conceptual anatomy showing current color trigger, preset swatches, custom color surface, hex field and feedback, optional light/dark preview.](assets/anatomy.svg)

## Dimensions and layout

![Popup width is 320px, capped at viewport width minus 32px; fine-pointer swatches are 24px with 4px gaps, coarse swatches 44px. The figure is illustrative and not to scale.](assets/dimensions.svg)

Trigger width follows its parent. Popup width is 320px, capped at viewport width minus 32px, and scrolls within available viewport height. The palette fills the color area; fine pointers use eight columns of 24px swatches with 4px gaps, while coarse pointers use 44px swatches and wrap.

The visual system uses the shared semantic colors, type and spacing rules in [DESIGN.md](../../../../DESIGN.md).

## State and interaction

Caller owns the color value and persistence. Picker validates the incoming value, maps invalid input to a neutral preview, and reports each edit through onChange. Presets and hex entry work with keyboard names; custom picker keyboard accessibility is a verification limitation unless supported by tests.

## Accessibility

Keyboard support: The trigger opens with Enter/Space. Preset buttons expose names, selected `aria-pressed` state and visible keyboard focus; focus alone does not select. The HEX field is labelled and accepts typed values. The Hue slider is keyboard operable with arrow keys. Escape closes the popup and restores trigger focus. Invalid values are identified in text and through `aria-invalid`.

## Props

| Prop                   | Type / values                        | Default      | Description                                                                                             |
| ---------------------- | ------------------------------------ | ------------ | ------------------------------------------------------------------------------------------------------- |
| `id`                   | string                               | **Required** | Identifies the trigger control.                                                                         |
| `value`                | string                               | **Required** | Controlled appearance color draft.                                                                      |
| `onChange`             | `(color: string) => void`            | **Required** | Receives each selected preset or edited color.                                                          |
| `disabled`             | boolean                              | `false`      | Prevents editing.                                                                                       |
| `preview`              | ReactNode                            | —            | Optional light/dark sample content.                                                                     |
| `appearanceColorStyle` | `(color, surface?) => CSSProperties` | —            | Maps a valid color and supported surface (`background`, `card`, `muted`, `secondary`) to CSS variables. |
| `isAppearanceColor`    | `(value: unknown) => boolean`        | —            | Validates the stored color contract.                                                                    |
| **Constants**          | `DEFAULT_APPEARANCE_COLOR: string`   | —            | Shared neutral fallback value.                                                                          |

## Architecture and state ownership

![Form owner owns current color + persistence. ColorPicker owns onChange(value). Popover / swatch controls owns open, focus, draft edit.](assets/architecture.svg)

ColorPicker is controlled: the form owns `value` and persistence, while the popup and temporary controls own only open, focus and draft editing mechanics. Every selection reports through `onChange`; invalid incoming values are represented without silently changing owner state. Appearance-color helpers validate and map values but own no state.

## Acceptance criteria

- Choosing a preset or valid hex value reports a new controlled value without persisting it.
- Invalid incoming values are announced as invalid and do not silently replace caller state.
- Presets have names and selected state; keyboard focus alone does not change the value.
- Hue slider responds to arrow keys and Escape returns focus to the trigger.
- Fine-pointer swatches are 24 × 24px in eight columns; coarse-pointer swatches are 44 × 44px with 4px gaps.
- Invalid stored colors are identified and do not silently replace the caller value.
