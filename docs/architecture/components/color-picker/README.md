---
type: Architecture
title: "ColorPicker component specification"
description: "Controlled appearance-color selection with presets, HEX editing and optional previews."
tags:
  - ui
  - component
  - architecture
---

# ColorPicker

## Overview

ColorPicker edits a consumer-owned appearance color using presets, a custom color surface and HEX text. It emits draft changes, never persists them, and can present consumer-provided light and dark previews.

**Shadcn Component:** Popover, PopoverTrigger, PopoverContent, PopoverTitle, Label, Input, Button

## Visual anatomy

![ColorPicker anatomy: 1. Trigger — swatch, HEX or validity label, chevron; 2. Presets — named selectable colors and check; 3. Custom area — saturation and hue selection; 4. HEX input — labeled text, validation and help; 5. Optional preview — separate light and dark panels.](assets/anatomy.svg)

## Dimensions and layout

![ColorPicker dimensions: Trigger: full available width; 20px swatch; Popover: 320px preferred; max viewport minus 32px; Scrollable popup limited to available height; Presets: 8 × 24px columns; coarse: 44px columns; Picker: 160px height; hue 20px; 8px separation; Preview: two equal columns, 8px gap/padding.](assets/dimensions.svg)

Shared semantic tokens and control rules follow the [design system](../../../../DESIGN.md). The diagrams illustrate the contract rather than measured browser geometry.

## Color specification

![ColorPicker color mapping: annotated regions and applicable states point to their semantic CSS variables or runtime color sources.](assets/colors.svg)

See [Default Theme Tokens](../../../../DESIGN.md#default-theme-tokens) for shared Light and Dark values. Trigger and HEX input states follow [Button](../button/README.md#color-specification) and [FormInput](../form-input/README.md#color-specification).

## Interaction

A valid appearance value displays its HEX equivalent where available. A valid wide-gamut color without an exact HEX equivalent is preserved until the user chooses a replacement. Invalid drafts are displayed with validation feedback; the neutral fallback supplies the swatch. Preset, picker and HEX edits emit changes to the consumer. Enter in the HEX field does not submit the enclosing form. Disabled state prevents edits. The consumer decides when to save, reset or recover from failure.

## Accessibility

**Keyboard navigation:** Supported. Tab reaches the trigger, preset buttons, picker controls and HEX input in logical order when available. Activate the trigger and preset buttons using keyboard activation; Escape dismisses the popover through its interaction contract. Custom picker controls must remain keyboard operable, with a visible focus indication. Presets have names and pressed state; the HEX field has a label, invalid state and described help. Selection and invalid feedback cannot rely on color alone. Use actual 44px preset targets for coarse pointers. Preview panels are labeled by theme.

**Standards:** [WCAG 2.2](https://www.w3.org/TR/WCAG22/).

## Props

| Prop                  | Type / values               | Default | Description                                              |
| --------------------- | --------------------------- | ------- | -------------------------------------------------------- |
| `id` (required)       | string                      | —       | Trigger identifier for the consumer's label.             |
| `value` (required)    | string                      | —       | Controlled appearance color or in-progress invalid text. |
| `onChange` (required) | Function receiving a string | —       | Receives an updated draft; does not persist it.          |
| `disabled`            | boolean                     | `false` | Prevents interaction.                                    |
| `preview`             | ReactNode                   | —       | Optional consumer content rendered in both theme panels. |

## Architecture

Consumer owns draft, saved value, validation and persistence. ColorPicker derives validity, HEX representation and preset selection from value, and emits edits. Popover owns visibility and focus. Picker owns transient pointer/keyboard interaction. Preview content belongs to the consumer; the picker supplies themed containers.

## Acceptance criteria

- Preset, custom and HEX interaction update the controlled draft only.
- Invalid drafts and wide-gamut values are communicated without silently replacing the saved color.
- Popup fits and scrolls within the viewport; coarse-pointer preset targets are at least 44px.
- Disabled controls cannot edit; Enter in HEX does not submit the parent form.
- Optional previews are independently labeled for light and dark appearance.
