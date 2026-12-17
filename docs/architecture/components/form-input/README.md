---
type: Architecture
title: "FormInput component specification"
description: "Standard workspace text and native input control."
tags:
  - ui
  - component
  - architecture
---

# FormInput

## Overview

Use FormInput for a standard workspace input. It aligns native input behavior with the shared form-control size and lets the consumer own labels, validation and value.

**Shadcn Component:** Input

## Visual anatomy

![FormInput anatomy: 1. Input boundary — actual focusable control; 2. Value or placeholder — editable native text; 3. Focus indication — conditional semantic ring.](assets/anatomy.svg)

## Dimensions and layout

![FormInput dimensions: 36px control height; 44px minimum on coarse pointers; 12px horizontal padding; 6px radius; 14px UI text; fluid width with min-width 0; No invisible extension of the control boundary.](assets/dimensions.svg)

Shared semantic tokens and control rules follow the [design system](../../../../DESIGN.md). The diagrams illustrate the contract rather than measured browser geometry.

## Color specification

![FormInput color mapping: annotated regions and applicable states point to their semantic CSS variables or runtime color sources.](assets/colors.svg)

See [Default Theme Tokens](../../../../DESIGN.md#default-theme-tokens) for shared Light and Dark values.

## Interaction

Typing and native input events follow the input type. The caller supplies a controlled value or an uncontrolled initial value, and determines validation and submission. Invalid and disabled states use the shared semantic treatment.

## Accessibility

**Keyboard navigation:** Supported. Tab and Shift+Tab reach enabled inputs; native editing keys and selection remain available. Associate a visible label with the input and describe errors programmatically. Preserve visible focus, contrast and the actual coarse-pointer control height. Disabled inputs are not editable or focusable. Read-only inputs preserve native read-only semantics.

**Standards:** [WCAG 2.2](https://www.w3.org/TR/WCAG22/).

## Props

| Prop                               | Type / values                     | Default             | Description                                                                                      |
| ---------------------------------- | --------------------------------- | ------------------- | ------------------------------------------------------------------------------------------------ |
| `type`                             | Native input type                 | Native text default | Selects the native input behavior.                                                               |
| `value`, `defaultValue`            | Native input values               | —                   | Controlled or uncontrolled value.                                                                |
| `onChange`                         | React input change handler        | —                   | Receives native change events.                                                                   |
| `disabled`, `required`, `readOnly` | boolean                           | Native defaults     | Native interaction and validation constraints.                                                   |
| `className`                        | string                            | —                   | Additional classes; preserve the standard dimensions.                                            |
| **Other native input props**       | React input attributes and events | Native defaults     | Accepted directly, including `id`, `name`, `placeholder`, `autoComplete`, `aria-*` and `onBlur`. |

## Architecture

Consumer owns the field value, label and validation. FormInput owns standard form dimensions; the native input owns focus, editing and form participation. Do not add local synchronized state.

## Acceptance criteria

- Fine-pointer control height is 36px; coarse-pointer minimum is 44px.
- The field remains shrinkable in a constrained layout and keeps its label association.
- Typing, disabled behavior and native form submission retain input semantics.
