---
type: Architecture
title: "UI labels provider"
description: "Reusable public contract for UI labels provider."
tags:
  - ui
  - component
  - architecture
---

# UI labels provider

Supply typed localized strings to shared components without embedding product copy in each control.

**Public exports:** `UiLabelsProvider`, `useUiLabels`, `englishLabels`, `UiLabels`. Public subpaths: `@taskmigo/ui/Labels`.

## Dimensions and layout

This provider API is nonvisual; dimensions do not apply. `UiLabelsProvider` supplies `englishLabels` by default and allows an ancestor to override strings for its descendants.

## State and interaction

Provider owns the label context for descendants. Consumers read it through `useUiLabels`; with no provider, the context default is English. Locale data must provide the full UiLabels contract.

## Accessibility

Keyboard support: Not applicable to this nonvisual context API. Consumers render their own named controls; this provider does not add focusable UI.

## Props

| Prop                      | Type / values    | Default      | Description                            |
| ------------------------- | ---------------- | ------------ | -------------------------------------- |
| UiLabelsProvider `labels` | UiLabels         | **Required** | Locale object supplied to descendants. |
| `children`                | ReactNode        | **Required** | Descendant component tree.             |
| `useUiLabels`             | `() => UiLabels` | —            | Reads the nearest labels provider.     |
| `englishLabels`           | UiLabels         | —            | Built-in English string set.           |

## Architecture and state ownership

![Provider supplies a complete UiLabels value; descendants read the nearest provider, or the English context default when no provider is present.](assets/architecture.svg)

The provider supplies one complete `UiLabels` value to descendants. The closest provider wins; absent an override, the context default is `englishLabels`. Components consume strings through `useUiLabels`; this context does not hold user preferences or persist locale.

## Acceptance criteria

- Descendants resolve the nearest provided label set, or the English default when no provider overrides it.
- Descendants resolve the nearest complete label set, with English as the default.
- Shared components read labels from context and do not persist or mutate the locale object.
