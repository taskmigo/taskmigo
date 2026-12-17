---
type: Architecture
title: "TaskmigoBrand component specification"
description: "Shared Taskmigo wordmark and decorative mark."
tags:
  - ui
  - component
  - architecture
---

# TaskmigoBrand

## Overview

TaskmigoBrand presents the product wordmark and its decorative double-check mark. It is an identity element, not a navigation action.

## Visual anatomy

![TaskmigoBrand anatomy: 1. Decorative mark — double check in primary surface; 2. Wordmark — visible Taskmigo name.](assets/anatomy.svg)

## Dimensions and layout

![TaskmigoBrand dimensions: 36 × 36px mark; 6px internal padding; 10px gap; 8px mark radius; 20px semibold wordmark with tight tracking; Intrinsic inline width; vertically centered; no hit target.](assets/dimensions.svg)

Shared semantic tokens and control rules follow the [design system](../../../../DESIGN.md). The diagrams illustrate the contract rather than measured browser geometry.

## Color specification

![TaskmigoBrand color mapping: annotated regions and applicable states point to their semantic CSS variables or runtime color sources.](assets/colors.svg)

See [Default Theme Tokens](../../../../DESIGN.md#default-theme-tokens) for shared Light and Dark values.

## Interaction

The component has no interaction or internal state. A consumer that needs navigation must supply a real link with an appropriate accessible name; the mark itself remains decorative.

## Accessibility

**Keyboard navigation:** Not applicable to the standalone wordmark. The decorative SVG is hidden from assistive technology; the visible Taskmigo text conveys identity. Do not create a focusable decorative element. Maintain readable foreground and primary-foreground contrast in both themes.

**Standards:** [WCAG 2.2](https://www.w3.org/TR/WCAG22/).

## Props

No public props.

## Architecture

Consumer owns surrounding layout and any navigation. TaskmigoBrand owns identity composition; the shared theme supplies semantic colors and typography.

## Acceptance criteria

- The visible name is Taskmigo; the decorative mark does not duplicate its accessible name.
- Mark, gap and text align vertically without introducing a standalone tab stop.
- Both themes use their semantic primary and foreground colors.
