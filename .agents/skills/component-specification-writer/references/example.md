# Illustrative component specification

This fictional search field demonstrates the presentation, not an implemented Taskmigo component or an approved visual baseline. All dimensions below are illustrative proposals, not measurements.

## Overview

A controlled search field combines a text input and clear action. The consumer owns the query.

## Visual Anatomy

![Illustrative search field anatomy: 1. Text input edits the query. 2. Conditional clear action clears a nonempty query. Both regions use shared controls.](search-field-anatomy.svg)

## Dimension and Layout Blueprint

![Proposed search field layout: fluid container width, 36px desktop minimum height, 12px horizontal padding and 44px compact or coarse-pointer minimum. Values are illustrative and must be resolved from shared controls before approval.](search-field-dimensions.svg)

## Component Hierarchy

```text
SearchField (public)
├── Input (shared primitive)
└── Clear button (shared primitive, conditional)
```

## State Ownership and Data Flow

```mermaid
flowchart LR
    Parent -->|query prop| SearchField
    SearchField -->|onChange| Parent
```

| State | Owner | Update |
| --- | --- | --- |
| Query | Consumer | Input or clear event |
| Clear visibility | Derived | Query is nonempty |

## Accessibility

**Keyboard navigation:** Supported. Tab and Shift+Tab move between the input and available clear action in logical order. Enter or Space activates the focused clear button. The clear action has an accessible name; the input has a programmatic label. Focus remains visible and returns to the input when clearing removes the focused clear action.

**Standards:** [WAI-ARIA APG Button Pattern](https://www.w3.org/WAI/ARIA/apg/patterns/button/) and [WCAG 2.2](https://www.w3.org/TR/WCAG22/).

## Props

| Prop | Type / values | Default | Description |
| --- | --- | --- | --- |
| `value` (required) | string | — | Controlled search query. |
| `onChange` (required) | Function receiving a string | — | Receives the query after typing or clearing. |

## Decomposition Decisions

Keep the clear action inside the field unless it gains independent behavior. Reuse shared primitives instead of creating new wrappers solely for the visual regions.

## Verification and Open Questions

Proposed checks: typing and clearing emit the expected value; keyboard and touch can clear; focus remains usable; compact layout does not overflow. No tests have been executed for this fictional example.
