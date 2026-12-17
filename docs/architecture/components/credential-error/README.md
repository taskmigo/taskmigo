---
type: Architecture
title: "CredentialError component specification"
description: "Generic authentication failure feedback."
tags:
  - ui
  - component
  - architecture
---

# CredentialError

## Overview

Use CredentialError to display a generic sign-in failure. It provides an actionable message without disclosing whether an account exists or why authentication failed.

**Shadcn Component:** Alert, AlertDescription

## Visual anatomy

![CredentialError anatomy: 1. Destructive alert boundary — semantic feedback; 2. Message — generic failure and retry guidance.](assets/anatomy.svg)

## Dimensions and layout

![CredentialError dimensions: Fluid width; intrinsic height with wrapping text; Alert spacing and radius inherit the shared primitive; No fixed height, overlay, or interactive hit area.](assets/dimensions.svg)

Shared semantic tokens and control rules follow the [design system](../../../../DESIGN.md). The diagrams illustrate the contract rather than measured browser geometry.

## Color specification

![CredentialError color mapping: annotated regions and applicable states point to their semantic CSS variables or runtime color sources.](assets/colors.svg)

See [Default Theme Tokens](../../../../DESIGN.md#default-theme-tokens) for shared Light and Dark values.

## Interaction

The consumer decides when to mount or remove the error. The component contains no retry action and never receives a server diagnostic or account-specific message.

## Accessibility

**Keyboard navigation:** Not applicable; the alert has no interactive descendants. Keep the message readable without relying on color. The shared alert role communicates the failure; do not move focus into static text solely because it appears. Maintain text and meaningful boundary contrast in both themes.

**Standards:** [WCAG 2.2](https://www.w3.org/TR/WCAG22/).

## Props

No public props.

## Architecture

Authentication outcome → consumer decides visibility → CredentialError renders fixed, generic feedback. No local state, request, or credential data is owned by the alert.

## Acceptance criteria

- Failure feedback is generic regardless of account existence.
- The message wraps without horizontal overflow.
- The alert exposes its semantic feedback role and adds no tab stop.
