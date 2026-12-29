---
type: Architecture
title: "Table and DataTable"
description: "Reusable public contract for Table and DataTable."
tags:
  - ui
  - component
  - architecture
---

# Table and DataTable

Render semantic tabular data, with DataTable adding server-owned sorting, filtering, visibility, paging, status and responsive row cards.

**Public exports:** `Table`, `TableBody`, `TableCell`, `TableHead`, `TableHeader`, `TableRow`, `DataTable`. Public subpaths: `@taskmigo/ui/Table`, `@taskmigo/ui/DataTable`.

Shadcn Component: Table, Alert, Skeleton, Button, Pagination, Select, Tabs, Popover.

## Visual anatomy

![Conceptual anatomy showing column headings, rows and cells, optional toolbar, loading/empty/error region, footer and paging.](assets/anatomy.svg)

## Dimensions and layout

![Table width follows its host and can scroll; DataTable cards appear below lg when renderCard is supplied. The figure is illustrative and not to scale.](assets/dimensions.svg)

Table and DataTable fill their host width; wide tabular content may scroll horizontally. With `renderCard`, DataTable uses row cards below the `lg` breakpoint. Row heights follow content; no fixed row size is specified.

The visual system uses the shared semantic colors, type and spacing rules in [DESIGN.md](../../../../DESIGN.md).

## State and interaction

The caller owns server results. `state` may control `pagination`, `sorting`, `columnFilters`, `globalFilter`, and `columnVisibility`. Toolbar edits stay draft-local until Apply succeeds; a rejected `onSearchChange` keeps the previous applied state and leaves its panel open. Loading, error and empty states are distinct. Card rows are optional under `lg`.

## Accessibility

Keyboard support: Table cells use native reading/navigation behavior; Tab enters interactive controls rather than every cell. Toolbar triggers use Enter/Space and Escape closes their popovers; sort/filter controls retain visible focus and expose names, selected values and disabled states. Header cells identify their data columns. Error and loading changes are announced through their status content.

## Props

| Prop                       | Type / values                                                                                                                                                                                 | Default         | Description                                                                                                                 |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `columns`                  | `ColumnDef<DataTableFeatures, TData>[]`                                                                                                                                                       | **Required**    | Column definitions; column `meta` may include `label`, `sortField`, text/select `filter`, `cellClassName` and `filterOnly`. |
| `data`                     | `TData[]` or `undefined`                                                                                                                                                                      | **Required**    | Current result page supplied by the owner.                                                                                  |
| `state`                    | `DataTableState`                                                                                                                                                                              | —               | Optional controlled slices: `pagination`, `sorting`, `columnFilters`, `globalFilter`, `columnVisibility`.                   |
| `subject`                  | `{ plural: string }`                                                                                                                                                                          | —               | Plural subject used in labels, messages and footer total.                                                                   |
| `status`                   | `{ loading?, skeleton?, error?, retry? }`                                                                                                                                                     | —               | Load state. `error` is text; `retry` is optional callback.                                                                  |
| `rowCount`                 | number or undefined                                                                                                                                                                           | —               | Server-known total; paging controls are offered when known.                                                                 |
| `onPaginationChange`       | `OnChangeFn<PaginationState>`                                                                                                                                                                 | —               | Receives controlled paging changes.                                                                                         |
| `onColumnVisibilityChange` | `OnChangeFn<ColumnVisibilityState>`                                                                                                                                                           | —               | Receives controlled visible-column changes.                                                                                 |
| `onSearchChange`           | `(search: DataTableSearch) => void \| Promise<void>`                                                                                                                                          | —               | Receives a combined `sorting`, `columnFilters`, and/or `globalFilter` patch; rejection preserves applied state.             |
| `toolbar`                  | `{ defaultVisible?, expression?, defaultSort?, sortFields? }`                                                                                                                                 | —               | Configures toolbar defaults, optional expression editor, initial sort and server-known sortable fields.                     |
| `empty`, `footerStart`     | ReactNode                                                                                                                                                                                     | —               | Caller-supplied empty replacement and footer content.                                                                       |
| `renderCard`               | `(row: Row<DataTableFeatures, TData>) => ReactNode`                                                                                                                                           | —               | Optional compact row renderer below `lg`.                                                                                   |
| **Other native props**     | Native table attributes/events for `Table`, `TableHeader`, `TableBody`, `TableRow`, `TableHead`, `TableCell`                                                                                  | Native defaults | These apply to each corresponding table element, not as nested props.                                                       |
| Exported types             | `DataTableFeatures`, `DataTableState`, `DataTableStatus`, `DataTableSubject`, `DataTableColumnMeta`, `DefaultSort`, `SortField`, `SortFieldsModel`, `DataTableSearch`, `ExpressionFilterSlot` | —               | Public types for feature setup, state/status, column metadata, sort models and search callback.                             |

## Architecture and state ownership

![Application / server owns rows + applied state. DataTable owns search patch / result. Table primitives owns rows, focus, viewport.](assets/architecture.svg)

The application owns server rows and the controlled DataTable state. Table receives page results; it does not fetch or persist them. Toolbar edits are local drafts until the owner accepts them. A rejected asynchronous search keeps the applied query/filter/sort and leaves its editor open; an accepted change resets pagination to page one.

## Acceptance criteria

- Header cells identify their columns and the table subject is announced in status and total messages.
- Loading, empty and error states replace rows distinctly; retry is available by keyboard when supplied.
- Rejected async searches retain applied state; accepted searches return paging to the first page.
- Compact cards preserve each row’s accessible content below `lg` when `renderCard` is supplied.
