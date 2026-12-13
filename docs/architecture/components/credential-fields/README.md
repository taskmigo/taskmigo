---
type: Architecture
title: "CredentialFields component specification"
description: "Native username, password and submit controls for authentication."
tags:
  - ui
  - component
  - architecture
---

# CredentialFields

## Overview

CredentialFields supplies a username field, password field and sign-in action within a consumer-owned native form. It does not authenticate, handle credentials in application state or own the form action.

**Shadcn Component:** Label, Input, Button

## Visual anatomy

![CredentialFields anatomy: 1. Username label and native input; 2. Password label and masked native input; 3. Sign in — native submit button.](assets/anatomy.svg)

## Dimensions and layout

![CredentialFields dimensions: 48px minimum for each input and the submit control; 8px gap within each label/input group; 4px top margin on submit; parent owns group spacing; Fluid field widths; no fixed form or viewport width.](assets/dimensions.svg)

Shared semantic tokens and control rules follow the [design system](../../../../DESIGN.md). The diagrams illustrate the contract rather than measured browser geometry.

## Color specification

![CredentialFields color mapping: annotated regions and applicable states point to their semantic CSS variables or runtime color sources.](assets/colors.svg)

See [Default Theme Tokens](../../../../DESIGN.md#default-theme-tokens) for shared Light and Dark values. Field interaction colors follow [FormInput](../form-input/README.md#color-specification); submit follows [Button](../button/README.md#color-specification).

## Interaction

The browser owns native input values, required validation and submission. Username and password autocomplete use their respective standard purposes. The consumer owns the action, method, server response and disabled state. The component does not request authentication itself.

## Accessibility

**Keyboard navigation:** Supported. Tab and Shift+Tab follow username, password and submit order. Enter submits through the native form when permitted; Space or Enter activates the focused submit button. Labels are associated with their inputs; password uses native masking. Preserve visible focus and readable contrast. Disabled controls cannot be edited or activated.

**Standards:** [WCAG 2.2](https://www.w3.org/TR/WCAG22/).

## Props

| Prop       | Type / values | Default | Description                                 |
| ---------- | ------------- | ------- | ------------------------------------------- |
| `disabled` | boolean       | `false` | Disables both fields and the submit action. |

## Architecture

Consumer owns the native form and authentication lifecycle. CredentialFields composes labeled native controls and Button; the browser owns editing, validation and form serialization. The authentication service owns credential verification.

## Acceptance criteria

- Fields retain username and password names, required validation and appropriate autocomplete.
- Each visible control retains the specialized 48px minimum.
- Submission follows native form semantics without component-owned authentication logic.
- Disabled state applies to all three controls.
