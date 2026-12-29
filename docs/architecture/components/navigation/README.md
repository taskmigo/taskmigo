---
type: Architecture
title: "Navigation components"
description: "Reusable public contract for navigation components."
tags:
  - ui
  - component
  - architecture
---

# Navigation components

Expose location, page movement and peer-section navigation using native links or a tab composite.

**Public exports:** `Breadcrumb`, `BreadcrumbItem`, `BreadcrumbLink`, `BreadcrumbList`, `BreadcrumbPage`, `BreadcrumbSeparator`, `Pagination`, `PaginationContent`, `PaginationItem`, `PaginationNext`, `PaginationPrevious`, `Tabs`, `TabsContent`, `TabsList`, `TabsTrigger`. Public subpaths: `@taskmigo/ui/Breadcrumb`, `@taskmigo/ui/Pagination`, `@taskmigo/ui/Tabs`.

Shadcn Component: Breadcrumb, Pagination, Tabs.

## Visual anatomy

![Conceptual anatomy showing breadcrumb trail, current page and ancestors, pagination links, tab list and selected panel.](assets/anatomy.svg)

## Dimensions and layout

![Breadcrumb, pagination and tabs follow parent content; tabs use 44px underline triggers or 32px segmented triggers, with 44px coarse-pointer minimum. The figure is illustrative and not to scale.](assets/dimensions.svg)

Content-sized breadcrumb and pagination rows wrap or scroll according to their parent. Tab panels follow their content. No component-level fixed width or height is specified.

The visual system uses the shared semantic colors, type and spacing rules in [DESIGN.md](../../../../DESIGN.md).

## State and interaction

Links remain links and do not own route state. Tabs own selected value when uncontrolled or accept controlled value/callback. Use the tablist arrow-key model and visible focus; links use normal browser keyboard behavior.

## Accessibility

Keyboard support: Breadcrumb and pagination links use Tab/Shift+Tab and Enter. Tabs use Tab to enter/leave the tablist and orientation-specific arrow keys to move; Home/End move to first/last tab when supported by the primitive. Focus and selected state remain visible and announced. Provide a navigation label for each distinct navigation landmark. Verify contrast and touch sizing; this specification does not claim conformance.

## Props

| Prop                          | Type / values                               | Default           | Description                                                                              |
| ----------------------------- | ------------------------------------------- | ----------------- | ---------------------------------------------------------------------------------------- |
| Breadcrumb / Pagination parts | Primitive props for the named semantic part | —                 | Compose list, item, link, current page, separator, previous/next navigation and content. |
| Tabs `value`                  | string                                      | —                 | Controlled selected tab.                                                                 |
| Tabs `defaultValue`           | string                                      | Primitive default | Initial selected tab when uncontrolled.                                                  |
| Tabs `onValueChange`          | `(value: string) => void`                   | —                 | Receives selected value changes.                                                         |
| Tabs `orientation`            | `horizontal` or `vertical`                  | `horizontal`      | Sets tablist orientation and corresponding keyboard behavior.                            |
| TabsList `appearance`         | `underline` or `segmented`                  | `underline`       | Selects the shared visual treatment.                                                     |
| TabsTrigger `value`           | string                                      | **Required**      | Associates the tab with its panel.                                                       |
| TabsContent `value`           | string                                      | **Required**      | Associates the panel with its tab.                                                       |
| **Other native props**        | Native props declared by each primitive     | Native defaults   | Individual `id`, `className`, `aria-*`, `data-*` and event props.                        |

## Architecture and state ownership

![Route / selection owner owns href or selected value. Navigation controls owns render / change event. Browser / tab primitive owns history, focus, keys.](assets/architecture.svg)

Breadcrumb and Pagination only render navigation destinations; route and page changes belong to the link consumer. Tabs owns selected state when uncontrolled, or reports changes through its controlled callback. Tab panels are selected by matching string values; visual appearance does not determine route state.

## Acceptance criteria

- Breadcrumb, pagination and tab triggers retain link/button semantics and visible keyboard focus.
- The current breadcrumb page and selected tab expose their current/selected states.
- Tabs use the configured orientation’s arrow keys without making each tab a separate Tab stop.
- TabsTrigger height is at least 44px in underline mode and 32px in segmented mode; coarse segmented tabs remain 44px high.
