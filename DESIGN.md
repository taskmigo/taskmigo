---
version: alpha
name: Taskmigo
description: Work, made clear. A calm and precise workspace for software teams.
colors:
  light:
    primary: "#4F46E5"
    x-primary-hover: "#4943CF"
    primary-foreground: "#FFFFFF"
    background: "#FFFFFF"
    surface: "#FAFAFB"
    foreground: "#1C1C1F"
    muted-foreground: "#62626B"
    border: "#E4E4E8"
    input-border: "#85858D"
    accent: "#EFF0FB"
    accent-foreground: "#383C8C"
    destructive: "#B91C1C"
    destructive-foreground: "#FFFFFF"
    success: "#166534"
    success-surface: "#DCFCE7"
    warning: "#92400E"
    warning-surface: "#FEF3C7"
    info: "#1D4ED8"
    info-surface: "#DBEAFE"
    focus: "#4F46E5"
    x-canvas: "#ECECF0"
    x-muted: "#E8E8ED"
    x-secondary: "#F1F1F3"
  dark:
    primary: "#A5B4FC"
    x-primary-hover: "#ACBAFB"
    primary-foreground: "#18181B"
    background: "#1C1C1F"
    surface: "#18181B"
    foreground: "#ECECEF"
    muted-foreground: "#A1A1AA"
    border: "#323236"
    input-border: "#6B6B73"
    accent: "#2B2B3C"
    accent-foreground: "#E4E4F0"
    destructive: "#FCA5A5"
    destructive-foreground: "#18181B"
    success: "#86EFAC"
    success-surface: "#14532D"
    warning: "#FCD34D"
    warning-surface: "#451A03"
    info: "#BFDBFE"
    info-surface: "#1E3A8A"
    focus: "#A5B4FC"
    x-canvas: "#111113"
    x-muted: "#34343A"
    x-secondary: "#27272A"
typography:
  page-title:
    fontFamily: Inter, system-ui, sans-serif
    fontSize: 1.5rem
    fontWeight: 600
    lineHeight: 1.33
    letterSpacing: -0.025em
  section-title:
    fontFamily: Inter, system-ui, sans-serif
    fontSize: 1.125rem
    fontWeight: 600
    lineHeight: 1.5
  body:
    fontFamily: Inter, system-ui, sans-serif
    fontSize: 1rem
    fontWeight: 400
    lineHeight: 1.5
  ui:
    fontFamily: Inter, system-ui, sans-serif
    fontSize: 0.875rem
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: Inter, system-ui, sans-serif
    fontSize: 0.875rem
    fontWeight: 500
    lineHeight: 1.5
  caption:
    fontFamily: Inter, system-ui, sans-serif
    fontSize: 0.75rem
    fontWeight: 400
    lineHeight: 1.5
  code:
    fontFamily: ui-monospace, monospace
    fontSize: 0.875rem
    fontWeight: 400
    lineHeight: 1.5
rounded:
  sm: 4px
  md: 6px
  lg: 8px
  xl: 12px
  full: 9999px
spacing:
  xs: 4px
  sm: 8px
  md: 12px
  lg: 16px
  xl: 24px
  2xl: 32px
  3xl: 48px
  control: 36px
  touch-target: 44px
  sidebar: 256px
  sidebar-collapsed: 56px
motion:
  feedback:
    duration: 120ms
    timingFunction: ease-out
  panel:
    duration: 180ms
    timingFunction: ease-out
components:
  button-primary:
    backgroundColor: "{colors.light.primary}"
    textColor: "{colors.light.primary-foreground}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    height: "{spacing.control}"
    padding: "{spacing.md}"
  button-primary-hover:
    backgroundColor: "{colors.light.x-primary-hover}"
    textColor: "{colors.light.primary-foreground}"
  button-primary-dark:
    backgroundColor: "{colors.dark.primary}"
    textColor: "{colors.dark.primary-foreground}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    height: "{spacing.control}"
  button-primary-dark-hover:
    backgroundColor: "{colors.dark.x-primary-hover}"
    textColor: "{colors.dark.primary-foreground}"
  button-secondary:
    backgroundColor: "{colors.light.background}"
    textColor: "{colors.light.foreground}"
    rounded: "{rounded.md}"
    height: "{spacing.control}"
  button-destructive:
    backgroundColor: "{colors.light.destructive}"
    textColor: "{colors.light.destructive-foreground}"
    rounded: "{rounded.md}"
    height: "{spacing.control}"
  input:
    backgroundColor: "{colors.light.background}"
    textColor: "{colors.light.foreground}"
    typography: "{typography.ui}"
    rounded: "{rounded.md}"
    height: "{spacing.control}"
  sidebar:
    backgroundColor: "{colors.light.surface}"
    textColor: "{colors.light.foreground}"
    width: "{spacing.sidebar}"
  sidebar-active:
    backgroundColor: "{colors.light.accent}"
    textColor: "{colors.light.accent-foreground}"
    rounded: "{rounded.md}"
  table-row:
    backgroundColor: "{colors.light.background}"
    textColor: "{colors.light.foreground}"
    typography: "{typography.ui}"
    height: "{spacing.touch-target}"
  panel:
    backgroundColor: "{colors.light.background}"
    textColor: "{colors.light.foreground}"
    rounded: "{rounded.lg}"
    padding: "{spacing.lg}"
  badge-success:
    backgroundColor: "{colors.light.success-surface}"
    textColor: "{colors.light.success}"
    rounded: "{rounded.sm}"
  badge-warning:
    backgroundColor: "{colors.light.warning-surface}"
    textColor: "{colors.light.warning}"
    rounded: "{rounded.sm}"
  badge-info:
    backgroundColor: "{colors.light.info-surface}"
    textColor: "{colors.light.info}"
    rounded: "{rounded.sm}"
---

# Taskmigo Design System

## Overview

Taskmigo is a professional workspace for QC, developers, project managers, business analysts, and product owners to manage work and configure dynamic ticket types and templates. The interface should feel calm, direct, compact, and predictable. Prioritize work over decorative dashboards. Make configuration powerful without forcing users to understand its internal architecture for ordinary tasks.

This document defines shared visual identity and implementation guidance, not screen-level product behavior. The [Product Specification](docs/index.md#product-specification) owns intended UI/UX, business behavior and permissions; the actual application and approved visual references provide implementation evidence. Do not infer unsupported features from visual examples. Use the public `@taskmigo/ui` API built on upstream `@taskmigo/shadcn` Base UI (`base-vega`) primitives and Tailwind CSS v4. Base UI is mandatory; do not install or import Radix UI. Customize the theme, not the primitives. Compose, don't fork. Preserve framework and authentication boundaries.

### Brand direction

**Slogan:** Work, made clear.

**Vision:** Bring clarity to complexity.

**Mission:** Empower teams to work their way, without unnecessary complexity.

Quiet confidence is the visual and verbal personality: calm, precise, approachable and purposeful. Clarity over complexity; flexible, not complicated; less friction, more flow; control with confidence; human by design. Brand supports the experience. It never competes with the task. One workspace, different perspectives, shared clarity. Use work-centric language, role-friendly navigation, progressive disclosure, human-readable terms and shared understanding across disciplines.

Validate changes from the repository root with `pnpm dlx @google/design.md@0.4.0 lint DESIGN.md`. CI runs the same linter with a pinned CLI version.

## Colors

Use zinc neutrals and one indigo interaction accent. Reserve semantic colors for actual outcomes: success, warning, information, and destructive operations. Never communicate state by color alone. Provide a readable status label or icon with accessible text.

Map matching light and dark roles to shadcn CSS variables; all components consume semantic variables rather than literal hex colors. Preserve upstream CSS variable names for standard Shadcn and Tailwind tokens. Prefix Taskmigo-owned CSS custom properties with `--x-` (for example, `--x-primary-hover`, `--x-appearance-color` and `--x-typeset-size`). When exposing a custom token through Tailwind's theme namespace, keep the required namespace before the prefix (for example, `--color-x-primary-hover` produces `bg-x-primary-hover`). Do not rename framework or third-party variables. The component tokens above describe the default light appearance unless a dark variant is explicitly named. In dark mode, substitute matching dark semantic roles throughout. Respect system appearance and allow an explicit override when supported. Verify WCAG 2.2 AA contrast for both themes, including focus and control boundaries.

For the primary action hover color, mix the primary color in OKLab with 10% of the theme's foreground color. Use the same formula in both themes for a subtle change in emphasis that adapts to the semantic palette. The hover HEX values above are rounded sRGB reference swatches for this derived color. Preserve the primary foreground and verify at least 4.5:1 text contrast in both normal and hover states.

Configurable appearance uses one persisted opaque OKLCH color independent of theme. Compose shared Shadcn badges with the `adaptive-color` CSS class and `appearanceColorStyle` public helper, selecting the actual surrounding semantic surface. Native `color-mix(in oklab, ...)`, relative OKLCH and `light-dark()` derive the opaque 12% tint, foreground (lightness 0.35 in light and 0.85 in dark, chroma capped at 0.12), and 60% foreground border. Browsers own color conversion and gamut mapping; no runtime color arithmetic or React theme hook is needed. Verify actual rendered pixels on Chromium, Firefox and WebKit against at least 4.5:1 text contrast and 3:1 meaningful boundary contrast on supported semantic surfaces. Keep a readable label and icon, never render arbitrary CSS or use the raw stored color as text. Invalid or missing appearance uses the neutral default `oklch(0.55 0 0)`. Existing semantic theme tokens remain unchanged.

## Typography

Use Inter for English and Vietnamese and Noto Sans JP for Japanese (Inter for Latin text inside it), and a monospace system font for technical identifiers, with system fallbacks. Use 16px for prose and ticket descriptions; 14px for dense controls, tables, and labels; 12px only for supplementary metadata. Keep titles at 24px unless hierarchy requires less. Use tabular numerals for numeric table columns where useful. Permit wrapping and text enlargement; never truncate a critical value without a way to reveal it. Ensure Vietnamese text and diacritics render correctly.

## Layout

Use a 4px-based spacing scale. Workspace form inputs, Base UI select triggers and standard form actions use shared UI compositions: 36px high for fine pointers, at least 44px on coarse-pointer layouts, 6px radius, 12px horizontal padding, 14px text, 16px icons and 8px gaps. Search may reserve additional leading space for its icon. The public Button has four sizes (xs 24px, sm 32px, md 36px, lg 44px); md is the default size. Icon-only actions use the same size scale with iconOnly and square bounds. All Button sizes have actual dimensions of at least 44 × 44px on coarse pointers. Button labels occupy one line and truncate with an ellipsis without losing the accessible name. Do not override control sizes at individual call sites; login retains its separate 48px minimum. Use an explicit responsive grid for filter toolbars: one aligned row on desktop, two equal filter columns with full-width search and sort on compact screens. Long selections must not expand grid tracks or introduce page overflow. Prefer native Tailwind breakpoint names and responsive layout primitives over arbitrary breakpoint values. Keep navigation and page actions stable across screens.

- Mobile: full-width ticket list, compact navigation, full-screen ticket detail and creation flows; no forced horizontal page scroll. Provide at least 44px touch targets for interactive actions.
- `md`: collapsible icon sidebar, compact list, stacked details as needed. People uses the same list controls as Tickets on compact screens, with touch targets of at least 44px.
- `lg`: persistent sidebar and data table with a consistent page toolbar: Filter, Sort and Columns start at the left edge above the table, and the total appears only in the pagination footer.
- `xl` and above: optional split-pane details when the viewport has enough usable width; keep the standalone detail route available.

Separate everyday workspace navigation from administration. Display only destinations supported by the product and appropriate to the user's permissions. Use Overview as the signed-in entry, with direct access to Tickets, People, Groups and Settings according to backend access. Use Tickets as the everyday working view; do not require navigating through an analytics dashboard. A search control in the ticket list searches supported ticket fields; a global search is not implied.

Use a consistent page heading, optional supporting copy, primary action, filters, content, and pagination. The workspace uses a 256px sidebar, 56px collapsed rail, 56px top bar (60px mobile), 32px desktop content padding, 16–24px touch padding, and 44px minimum desktop ticket list rows. Use neutral labels for configurable statuses, not hardcoded workflow colors. Use Ticket, Ticket Type, Ticket Field and Ticket Template consistently in the UI, code, and documentation; types and fields remain configurable. Keep technical authorization and system controls in Settings, and do not show unimplemented destinations. Table columns should prioritize title and status, then type and timestamps as space permits. On small screens, use compact rows with visible labels for the specialized Ticket list. Administrative Data Tables use one Shadcn Table at all viewport widths with the upstream horizontal overflow container and the semantic card surface for the table header. Preserve list filters and scroll position when returning from a detail screen where practical.

Ticket creation, detail and editing use the same responsive Description and Properties workspace layout. Place the page title and primary actions in the same header, wrapping on smaller screens. Keep Title full width above the panels. Properties contains Ticket Type, Status and additional template fields in a responsive grid. With no Description, Properties occupies the full width. Expose attachment controls only when supported by the product contract. Use Lexical for visual editing and Markdown import/export only. Render read-only CommonMark and GFM through a non-editable Lexical editor with the same nodes, node theme and document spacing as Visual mode, so both show the same document identically. Define the theme once with shared Tailwind utilities and semantic tokens; do not add a second document stylesheet or a reader-only style for a node that Visual mode can edit. Read-only mode also formats Markdown that Visual mode keeps in source mode, such as nested quotes, thematic breaks and footnotes. Color the source in a fenced code block by its language in both modes, through Lexical's Shiki extension. Map the colors of the Shiki theme to the syntax color tokens of the code editor, so code follows the appearance; a fence without a known language stays plain. Give every code block a header that does not scroll with the code: the full name of the language at the top left, as written in the Markdown when Shiki does not know it and empty when the fence names none, and a copy button at the top right. Copying is asynchronous and can fail, so every copy button shows and announces, next to its icon, that it is copying, has copied or has failed; success clears after two seconds and a failure stays until the next attempt. A read-only task keeps the Visual marker and has a disabled, named checkbox for assistive technology; reserve the pointer cursor for editable tasks. Keep editor controls separate from the document theme. The installed template's `description` STRING field opts into the shared composer; all other fields retain their declared controls. Source editing retains the exact Markdown and switches to visual only when a round-trip preserves it. Render raw HTML as inert text, block unsafe link schemes, and represent external image references as links or visible text without fetching remote images. Unsupported visual-editor source remains available in Markdown mode. Compose contextual command menus, selection-only formatting and mode controls from shared Shadcn primitives; use upstream Textarea for source editing and a Lexical contenteditable surface for the visual document. Use one bordered semantic card for the editor, with label and muted character count at the left of a sticky header and small shared Button controls at the right (primary selected, ghost unselected). Below the small viewport breakpoint, stack the label and character count on the left and display both mode controls as icon-only 44 × 44px Buttons in a single header row without a segmented background. Keep accessible mode names and selected state at every viewport; from the small breakpoint retain visible labels and the grouped surface, allowing wrapping where necessary. Keep visual content borderless within the card, with an inline muted placeholder at the first line, and use monospace source editing. Both editing modes have a 160px minimum content-surface height, grow and shrink naturally with the document and use page scrolling rather than an independently scrolling or manually resizable editor. On wide desktop, the shared workspace may stretch the editor to match Properties; do not size the editing surface from the viewport height. Keep block actions in the contextual selection menu rather than a separate toolbar. Anchor selection formatting to the selected text using the Shadcn Popover root and the underlying Base UI virtual-anchor Positioner and Popup in the shared Markdown composition. Let Base UI handle collision avoidance and layout tracking; do not estimate toolbar dimensions or manually position the popup. Keep the selected text unobstructed when there is room on either side, preserve selection focus, and allow controls to wrap on narrow screens. Expose only Markdown-representable commands through a single capability registry. Keep block commands accessible without hover or drag. No decorative background, glow or gradients in the workspace. Keep neutral semantic surfaces and the approved 256px sidebar; do not expose unsupported attachment, draft or custom-field behavior.

On `/org/{key}/tickets/new` and the Ticket detail edit form, MarkdownEditor keeps `/table` at the caret in the existing slash menu. Show column counts first, then body row counts under a breadcrumb. Use default Buttons for the highlighted count and ghost Buttons for the remaining options, each at least 44px high on touch screens. Insert immediately after the second choice. When a cell is active, show a small secondary Table actions Button with a Popover of small ghost Buttons. Alt+F10 focuses the trigger. Show the active alignment as pressed and omit unavailable destructive actions. Keep coarse-pointer targets at least 44px high. Use the editor theme for borders, muted header cells and a horizontally scrollable table wrapper.

## Elevation & Depth

Use borders and subtle surface changes as the primary hierarchy. Reserve shadows for floating menus, dialogs and sheets; avoid elevated cards for each table row. Keep overlays visually distinct with a restrained backdrop. Ensure focus remains visible and is restored when an overlay closes.

## Shapes

Use 6px controls, 8px panels, and 12px larger dialogs. Pills are appropriate for compact status labels or avatars, not every action. Use one consistent Lucide icon style; prefer 16px control icons and 20px navigation icons. Icon-only actions need accessible names and tooltips where helpful.

## Motion & Micro-interaction

Use brief transitions for hover, focus, and panel changes. Honor reduced-motion preferences. Do not animate layout changes in ways that interrupt typing, scrolling, or reading. Preserve the visible content when a filter refreshes if possible; avoid flicker. The connecting screen may loop its text shimmer and glow while it waits, stays for at least one second so that it does not flicker, and fades out with the panel duration. Show progress for asynchronous mutations, prevent accidental duplicate submissions, and display a success state only after a confirmed server response.

## Voice & Content Strategy

Use plain, concise, action-oriented language. Prefer specific verbs such as Create ticket, Save changes, Activate new version, and Retire ticket type. Clearly differentiate required fields, validation failures, missing data, permission limitations, and network failures. Never expose raw stack traces. Use localized labels, flexible text containers, and locale-aware dates. Avoid marketing copy inside working screens.

## Components

### Required component mapping

Use this matrix as the component-selection contract, not a list of alternatives. In the Public API column, names refer to exports from `@taskmigo/ui` unless explicitly marked as a semantic HTML composition. **Available** means the current public API supports the composition; **Add first** means the named upstream Shadcn primitive must be installed in `packages/shadcn`, re-exported through `packages/ui`, and reviewed before implementing the feature. Do not import the vendored package or Radix directly from an application. Missing product capabilities remain out of scope even when a component is listed.

#### Forms and actions

| UI element                                                             | Shadcn primitive | Public API / required composition                                                                                                                       | Availability |
| ---------------------------------------------------------------------- | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| Text, number, date, datetime or UUID input                             | Input            | `FormInput` with the appropriate native input type; `Label` associated by id                                                                            | Available    |
| Text search in a form, picker or panel                                 | Input            | `SearchInput`, a `FormInput` with a leading Lucide Search icon and 36px leading padding                                                                 | Available    |
| Type and sorting filters                                               | Select           | `Select` with items and controlled value + `FormSelectTrigger` + `SelectValue` + `SelectContent` + `SelectItem`                                         | Available    |
| Required or optional form selection, including BOOLEAN and ENUM fields | Select           | `Select` + `FormSelectTrigger` + `SelectValue` + `SelectContent` + `SelectItem` + `Label`; preserve required validation, optional clearing and FormData | Available    |
| Multiple ENUM value                                                    | Combobox         | `MultiSelect` with options, `Label` and form name; searchable options and one removable chip per choice; it submits one form entry per choice           | Available    |
| Choice from a long list                                                | Combobox         | `SearchSelect` with options, `Label`, a search label and `matches`; the search box opens with the options, and `notice` replaces them while they load   | Available    |
| Immutable value inside a form                                          | Input            | `LockedInput` with an associated `Label`; read-only, focusable and copyable, muted surface and trailing Lucide Lock icon                                | Available    |
| Field labels                                                           | Label            | `Label` with htmlFor; do not substitute placeholder text for a label                                                                                    | Available    |
| Field group, description and field-level error                         | Field            | `Field`, `FieldLabel`, `FieldDescription`, `FieldError`                                                                                                 | Add first    |
| Primary submit, create or save                                         | Button           | `Button` default variant; one primary action per form                                                                                                   | Available    |
| Cancel, retry or pagination                                            | Button           | `Button` outline variant                                                                                                                                | Available    |
| Remove or archive action that opens or precedes a confirmation         | Button           | `Button` destructive-outline variant                                                                                                                    | Available    |
| Back link or tertiary form action                                      | Button           | `Button` ghost variant, using `formLinkVariants` on a semantic Link                                                                                     | Available    |
| Icon-only action                                                       | Button           | `Button` ghost, iconOnly with a size; accessible name and adequate touch target                                                                         | Available    |
| Long multiline text, such as a description                             | Textarea         | `Textarea` with associated label and shared form styling                                                                                                | Available    |
| Optional independent boolean choice or field selection                 | Checkbox         | `Checkbox` with label; not a substitute for the nullable BOOLEAN select                                                                                 | Available    |
| Binary rule or preference                                              | Switch           | `Switch` with an associated label; immediate setting or a rule of an unsaved draft                                                                      | Available    |
| Choice between a few views of the same list                            | Toggle Group     | `ToggleGroup`, `ToggleGroupItem`; exactly one pressed item and an accessible group name                                                                 | Available    |

#### Shell, navigation and page composition

| UI element                                                                   | Shadcn primitive                                               | Public API / required composition                                                                                                                                                                                                                                                                                                                                                                        | Availability                       |
| ---------------------------------------------------------------------------- | -------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| Desktop sidebar and collapsed rail                                           | Button                                                         | Semantic aside and nav with `linkButtonVariants` on Link; secondary active, ghost inactive                                                                                                                                                                                                                                                                                                               | Available; approved shell          |
| Mobile navigation drawer                                                     | Sheet                                                          | `Sheet`, `SheetTrigger` with `render` Button, `SheetContent`, `SheetHeader`, `SheetTitle`, `SheetDescription`; open from left                                                                                                                                                                                                                                                                            | Available                          |
| Top bar and current-page trail                                               | Button                                                         | Semantic header, text and Lucide ChevronRight; icon Button for sidebar and appearance                                                                                                                                                                                                                                                                                                                    | Available; approved shell          |
| Account and appearance menu                                                  | Popover                                                        | `Popover`, `PopoverTrigger` with `render` Button, `PopoverContent`; Appearance and Theme color are compact icon and swatch choices (approved exception: `aria-pressed` buttons in labelled groups, Lucide icons and a two-tone swatch per color); native logout form                                                                                                                                     | Available; approved shell          |
| Organization switcher                                                        | Popover                                                        | Outline `Button` trigger with the Lucide Building2 icon, the name and ChevronsUpDown, icon only on the compact rail; `PopoverContent` with `SearchInput`, an indented list of ghost `linkButtonVariants` links with a Check on the selected one, an Instance administration entry with the Server icon above the list for Users who have pages of the Instance, and a ghost link to manage Organizations | Available; pending visual approval |
| Overview destination tile                                                    | Card, Button                                                   | `Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardContent`; `linkButtonVariants` link variant on Link                                                                                                                                                                                                                                                                                           | Available                          |
| Settings destination row                                                     | Button                                                         | Full-width ghost `linkButtonVariants` on Link, icon, label, description and ChevronRight                                                                                                                                                                                                                                                                                                                 | Available                          |
| Home sign-in and workspace entry                                             | Button                                                         | `linkButtonVariants` on Link; outline header action, default large main action                                                                                                                                                                                                                                                                                                                           | Available                          |
| Account settings                                                             | Dialog, Select                                                 | `Dialog`, `DialogContent`, `DialogHeader`, `DialogTitle`, `DialogDescription`; opened from the account menu, settings that save at once, no footer                                                                                                                                                                                                                                                       | Available                          |
| Full Shadcn sidebar, breadcrumb, dropdown menu, avatar, tooltip or separator | Sidebar, Breadcrumb, Dropdown Menu, Avatar, Tooltip, Separator | Add only for an approved migration or new use; do not replace the approved shell implicitly                                                                                                                                                                                                                                                                                                              | Add first                          |

Keep the existing shell compositions until a separate visual change is approved. Workspace pages other than Overview present their content in one `ContentCard` (bordered, rounded, semantic background) on a tinted canvas; the sidebar, top bar and breadcrumb stay outside it. Quiet (ghost) actions use a foreground-tinted hover that stays visible on that canvas, and every Button shows a 2px focus ring that keeps 3:1 contrast. Both come from the shared Button variants, never from call sites. The native semantic layout containers, brand artwork and Lucide icons are not competing component libraries.

#### Data, detail and feedback

| UI element                                            | Shadcn primitive                        | Public API / required composition                                                                                                                                                                                                                                                                              | Availability                       |
| ----------------------------------------------------- | --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| Desktop tickets and administrative lists (all widths) | Table                                   | `Table`, `TableHeader`, `TableHead`, `TableBody`, `TableRow`, `TableCell`; administrative `DataTable` follows the Shadcn guide with native TanStack Table manual pagination and authorized server counts                                                                                                       | Available                          |
| Organizations, a small complete hierarchy             | Table, Popover, Dialog, Alert Dialog    | `Table` without pagination, names indented by level, the key below the name on compact screens; one ghost icon-only `Button` per row opens a `Popover` of ghost actions; `Dialog` for create, rename, move and history; `useDialogs().confirm` for archive and restore                                         | Available; pending visual approval |
| Projects of an Organization and their members         | Table, Popover, Dialog, Alert Dialog    | The pattern of Organizations without levels; its members reuse the list and person page of the People of an Organization                                                                                                                                                                                       | Available; pending visual approval |
| Compact ticket list                                   | Badge, Button where an action is needed | Semantic list and full-row Link; visible status Badge, title and metadata                                                                                                                                                                                                                                      | Available                          |
| Compact detail fields                                 | Badge                                   | Semantic definition list with `Badge` for status/effect; do not simulate a table with divs                                                                                                                                                                                                                     | Available                          |
| Configurable status                                   | Badge                                   | `Badge` secondary variant; neutral status styling                                                                                                                                                                                                                                                              | Available                          |
| Lifecycle, completion and draft-change labels         | Badge                                   | `Badge` success for active, added or complete, warning for unsaved or incomplete, accent for modified, secondary for retired, archived or superseded, outline for plain rules; always with a readable word                                                                                                     | Available                          |
| Determinate completion                                | Progress                                | `Progress` with an accessible name, next to the same value as text                                                                                                                                                                                                                                             | Available                          |
| Ticket history                                        | Button, Pagination, Alert               | `Pagination` and `PaginationContent`/`PaginationItem` with `Button` (outline for the current page, ghost otherwise, Previous and Next) for numbered pages; one expandable event per `Button`-like row with `aria-expanded`; `Alert` destructive for failure; unified text diff in a bordered `font-mono` block | Available                          |
| Ticket pagination                                     | Button                                  | Previous and Next `Button` outline with Chevron icons; server-provided total and disabled boundaries                                                                                                                                                                                                           | Available                          |
| Detail, configuration or template information panel   | Card where a reusable card is needed    | `Card` for independent panels; existing semantic bordered sections and definition lists for detail fields                                                                                                                                                                                                      | Available                          |
| Recoverable page, list or form failure                | Alert                                   | `Alert` destructive + `AlertTitle` + `AlertDescription`; outline `Button` when retry is supported                                                                                                                                                                                                              | Available                          |
| Empty or filtered-empty list                          | Button                                  | Semantic bordered empty panel with readable heading, description and clear-filters `Button`                                                                                                                                                                                                                    | Available                          |
| Loading placeholder                                   | Skeleton                                | `Skeleton` with accessible loading status; existing semantic role=status remains allowed                                                                                                                                                                                                                       | Available                          |
| Connecting to the workspace                           | shimmer utility                         | `StatusScreen` over the blurred, inert page; `Button` outline for retry and ghost for sign-out on failure                                                                                                                                                                                                      | Available                          |
| Inline field validation                               | Field                                   | `FieldError` linked to its control; retain native validation until Field is installed                                                                                                                                                                                                                          | Add first                          |
| Transient confirmed mutation result                   | Sonner                                  | `Toaster` and toast API through shared UI boundary                                                                                                                                                                                                                                                             | Add first                          |
| Focused modal editing, when approved                  | Dialog                                  | `Dialog`, `DialogTrigger`, `DialogContent`, `DialogHeader`, `DialogTitle`, `DialogDescription`, `DialogFooter`; opened with `useDialogs().open`                                                                                                                                                                | Available                          |
| High-impact confirmation                              | Alert Dialog                            | `useDialogs().confirm`; compose `AlertDialog` with `AlertDialogContent`, `AlertDialogTitle`, `AlertDialogDescription`, `AlertDialogCancel` and `AlertDialogAction` only when the question needs more than text                                                                                                 | Available                          |
| Multi-pane editing beside the current form            | Sheet                                   | `Sheet`, `SheetContent` with workspace size (780px, full width on compact screens), `SheetHeader`, `SheetTitle`, `SheetDescription`, opened with `useDialogs().open`; keep the panel open when the user presses outside while it holds edits                                                                   | Available                          |
| Bounded picker or review                              | Dialog, Sheet                           | `useDialogs().open` with a `Dialog` on wide screens and a bottom `Sheet` with `SheetFooter` on compact ones; fixed header and actions, scrolling content. One that searches the server keeps its size and place while it loads, finds nothing or fails, and lists the choices after the results                | Available                          |
| Type detail section navigation                        | Tabs                                    | `Tabs`, `TabsList`, `TabsTrigger`, `TabsContent`; only for an approved editor                                                                                                                                                                                                                                  | Available                          |

#### Implementation rules

- Use the Shadcn Base UI registry (`base-vega`) for all installed and future components. Use `render` for interactive trigger composition; for navigation, style a real Link with `linkButtonVariants` or `formLinkVariants` (Shadcn `buttonVariants`) to preserve link semantics. Do not use `asChild` or a button role on a link.
- Use the listed primitive and public composition; do not use a custom clickable div, handmade select/menu/dialog or an unrelated component as a substitute.
- If a required primitive is not available, install the pinned upstream Shadcn component and expose its supported API through `@taskmigo/ui` before implementing the consuming UI. Keep the vendored source unchanged and review the dependency and visual impact.
- Use semantic HTML for page structure, navigation links, forms and the explicitly listed native compositions; do not wrap layout-only elements in Shadcn components just to increase component usage.
- For workspace forms use Button and the shared FormInput and FormSelectTrigger compositions. Use explicit non-default Button sizes and raw Input only for mapped specialized surfaces, including the 48px `CredentialFields` login composition (Label, Input, Button) and `CredentialError` (Alert, AlertDescription).
- Every UI proposal and review must name the route, UI element, mapped primitive, public composition, variant, size, and required states. Add a mapping here before implementing an unmapped reusable pattern; update existing mapping rather than creating a competing rule elsewhere.
- Verify the real browser screen and the relevant interaction/accessibility behavior. The component mapping does not authorize changing a previously approved baseline.

### Authorization screens

Function first, brand second. On desktop, put the sign-in task in the larger, brighter area, with a 24rem maximum form width, a prominent 40px to 48px functional heading and a quieter supporting brand panel. Keep the slogan smaller and less visually prominent than the sign-in heading. Use abstract, low-contrast workflow motifs only as decoration; never imply unsupported product features.

On mobile and portrait tablets, use a compact tinted brand header with a small motif, then a full-width rounded form surface with generous spacing. Do not squeeze the desktop split into a narrow viewport. Keep primary form controls at least 48px high, using existing Shadcn variants and composition-level sizing, without modifying upstream component source. Preserve the visible labels, error recovery, native submit, password manager compatibility and server-owned CSRF flow. Do not introduce unsupported links or authentication options.

### Application shell

Use the required shell mapping above. Use one navigation model across devices. Keep the user account and theme controls accessible. Sidebar visibility is not an authorization boundary.

### Ticket list

Ticket Type identity on `/org/{key}/tickets`, `/org/{key}/tickets/[ticketId]`, `/org/{key}/tickets/new`, and `/org/{key}/ticket-types` (including type details) uses one compact Shadcn `Badge` outline composition with the public adaptive-color helper, a bounded Lucide icon and readable label. Use the neutral appearance for unavailable or unrecognized metadata. For Ticket Type filters and required creation selection, use Base UI `Select` with `FormSelectTrigger` (36px fine pointer, 44px coarse pointer), `SelectValue` and `SelectItem` containing the shared Badge, with keyboard and required-selection semantics. This rich selection is an explicit exception to the ordinary native form select. Use the popover token for options and the accent token for focused options.

Use the required data-list, search, filter and pagination mappings above. Search by supported title filters; use type scoping, permitted filtering and sorting, and server-provided authorized counts. Never derive global totals from a partially loaded page. Offer skeleton, empty, filtered-empty, error, and permission-appropriate states. Show a clear reset action for active filters. Custom-field filters require a proven compatible query context.

### Ticket detail and creation

Use the required form and detail mappings above. Ticket creation, detail and editing use semantic bordered sections with the shared card surface and foreground tokens, matching borders, and aligned top edges on wide desktop. Description fills at least the height of Properties and grows independently for longer content. Properties retains its own height and stays sticky below the workspace header, scrolling internally only when taller than the available viewport. Stack naturally sized, non-sticky panels on compact screens. Ticket Type badges use the actual card surface for adaptive appearance. A Dialog or Sheet needs an approved interaction design; keep the standalone creation route. Create from an active ticket type with its current published template. Render existing tickets using the pinned template version, not the latest version. Render fields by the actual supported data types: STRING, NUMBER, BOOLEAN, DATE, DATETIME, UUID, and ENUM. Treat description, priority, and due date as optional template-defined fields, not built-in fields. Use explicit status labels; do not imply enforced workflow transitions or a fixed status enum. Preserve immutable identities. Submit changed keys only when editing; distinguish clearing an optional value from leaving it unchanged. Use server validation as authoritative.

### Ticket types and template editor

On `/org/{key}/tickets`, keep Filter, Sort and Columns in one compact toolbar row using the public md outline Button composed with `PopoverTrigger render` and a plain Lucide icon that keeps the symmetric 12px padding (equal widths on compact screens, 44px coarse targets); the open state comes from the Button's own `aria-expanded` styling and applied filters show their count in the label. Use Shadcn Popover with neutral icon/title headers and semantic accent for table headers. The approved Basic/Expression mode selector uses the shared Tabs segmented appearance, with a muted track, active background and primary text; retain the existing underline appearance for section navigation. Sort rules use a field Select, secondary icon-only direction Button with an explicit accessible direction, and ghost removal/reorder Buttons; show reorder only for multiple rules. Column visibility uses the public Shadcn Checkbox with a full-width labelled row, 32px minimum fine-pointer row height and 44px coarse-pointer target. Title stays checked and disabled with a lock icon; optional columns toggle immediately. Display the read-only logical preview directly below the expression editor in the popup's bounded scroll area, not nested scrolling panels. Retain AND/OR badges and their tree connectors without redundant explanatory labels; use comfortable internal padding. Expression input uses the shared CodeEditor composition backed by CodeMirror 6; it is a code-specific exception to the Shadcn Textarea mapping, not a replacement for ordinary form fields. Keep the associated label, 96px minimum and 160px maximum editor height, native editor keyboard/IME behavior, semantic border/focus/invalid states and existing light/dark syntax colors. CodeMirror owns the editable DOM, scrolling, completion placement and keyboard navigation; do not render a second text layer or measure a synthetic caret. A document of several lines, such as a Statement condition or the JSON of a playground input, uses the `multiline` option: line numbers, paired brackets, bracket indentation, a preselected candidate that Enter or Tab accepts, and a taller surface. Use the generated canonical ANTLR lexer for lexical decorations only, never validation; preserve source and offsets without duplicating grammar. Local completion candidates and replacement ranges use the current authorized fields and the active caret. Server validity and logical preview use the exact current draft and schema revision. Keep the popup out of normal layout, use semantic popover colors and 44px coarse-pointer targets, and preserve draft/reset and Apply authorization. Render syntax and server diagnostics with CodeMirror lint range marks and error tooltips on hover or tap. Place compact validation status icons beside the associated label, with accessible status text. Keep an accessible error summary and visible unlocated errors without reserving a separate diagnostics area. The generated parser provides advisory syntax-only diagnostics; the server remains authoritative for validity and Apply.

On `/org/{key}/ticket-types/[ticketTypeId]`, compose appearance editing from `Label`, shared `ColorPicker`, `Select` with `FormSelectTrigger` for the finite icon registry, and the shared outline Badge for live preview. The ColorPicker uses Shadcn `Popover` with outline `Button` trigger (36px fine pointer, 44px coarse pointer), ghost `Button` preset swatches with `size="xs"` and `iconOnly` with accessible names, native title tooltips and independent selection/focus styling. Selected swatches show a bare 14px Lucide Check with explicit white-first foreground metadata and no background or selection ring; keyboard focus alone uses the shared Button focus-visible ring. Use white check ink when the rendered preset achieves at least 3:1 contrast, otherwise black. Require at least 3:1 and enforce this white-first policy for all 16 fixed pairs in Chromium, Firefox and WebKit. The check foreground is UI metadata, never persisted or used to alter the preset OKLCH color. Use a full-width eight-column, two-row 24px square palette for fine pointers, with at least 4px gaps distributed evenly across the available width so both ends align with the color area. Use responsive wrapping with 44px square swatches for coarse pointers and distribute spare width in the same way. Avoid a visible button border around unselected colors. Compose the custom color area and hue slider using `react-colorful`'s `HexColorPicker` (the explicit shared UI library exception), with a Shadcn `FormInput` for six-digit opaque HEX. Expose only HEX selection to users; never show raw OKLCH inputs or advanced channel sliders. Each of the 16 presets is an explicit six-digit HEX color matching the previous rendered sRGB swatch. Recognize legacy OKLCH values without silently changing the stored draft; convert every new preset or custom HEX selection to validated OKLCH at the UI boundary. Use Culori for color-space conversion only at this UI boundary. The exhaustive client regression test requires all 16,777,216 opaque sRGB HEX values to round-trip exactly through the validated six-decimal OKLCH wire string. Display uppercase six-digit HEX in both the trigger and input, regardless of whether the color is a preset or custom. Preset names are only for tooltips and accessible swatch names; never display a guessed color name. Preserve the original draft when opening or reselecting the same HEX, and use No HEX equivalent in the trigger when a color cannot be projected without clipping. Render the same supplied preview in scoped light and dark semantic surfaces. Keep the palette keyboard accessible, restore trigger focus on Escape, and allow internal scrolling within small viewports. Selection updates only the form draft; OKLCH remains the sole persisted format and arbitrary CSS is not permitted. Use the default `Button` for Save appearance and outline `Button` for Reset appearance, with the shared responsive control sizing. Disable invalid, unchanged or in-flight saves, preserve partial-update semantics, show inline validation, confirmed status text and destructive `Alert` on failure. Reset is an editable draft until saved. Keep the template history separate.

Use the mapped Table, form controls, Tabs, Field and confirmation components when their product capabilities are approved and the required primitives are installed. Distinguish active and retired ticket types and draft, published, and retired template versions. Show version and lifecycle state prominently. Only drafts allow field-set editing. Preview the form from the current draft without publishing. Warn that publishing affects new tickets and does not rewrite existing ones. Retiring a current version may prevent new tickets; confirm the impact before submission. Preserve published field identities and prohibit changes to their key or data type. Support no generic deletion action.

### Language

The interface supports English, Vietnamese and Japanese. The Account dialog shows a Language `Select` with `FormSelectTrigger` whose first item follows the sign-in provider and whose other items are the supported languages written in their own language. All text, dates and numbers come from the message catalogs in `client/hosts/web/messages`, which keep identical keys and placeholders; English wording stays unchanged. Shared `@taskmigo/ui` components take their text from `UiLabelsProvider` and keep English defaults, and Dialog and Sheet use localized close buttons. Layouts must tolerate longer Vietnamese and Japanese text. Ticket data entered by users is never translated.

### Shared feedback

Use the required feedback mappings above for inline errors, recoverable page problems and confirmed transient outcomes. Provide labeled loading states, clear error recovery, predictable tab order, visible focus, and semantic controls. Confirm high-impact operations; do not use confirmation dialogs for ordinary reversible edits. Leaving a page with unsaved changes is confirmed by the shared Alert Dialog of `UnsavedChangesProvider`; a form reports its state with `useWarnBeforeLeaving` and its Cancel link carries `data-discards-changes`. Use the same primitives and token mapping in administrative surfaces after their capabilities are verified.

## Do's and Don'ts

- Do reuse shadcn primitives and semantic theme variables; do not introduce a competing component system or hardcode palette values in domain components.
- Do keep one primary action per working context; do not fill workspaces with decorative charts, gradients, or oversized headings. The glow of `StatusScreen` is the one exception, because no work is on screen yet.
- Do use accessible labels, keyboard interaction, and responsive layouts; do not rely on hover, color, or icons alone.
- Do render dynamic fields using real metadata; do not hardcode sample ticket types, fields, workflow transitions, or unsupported assignment, deletion, or Kanban behavior.
- Do preserve permission-aware results and enforce authorization on the server; do not assume hidden navigation secures an operation.
- Do validate both themes, loading and error states, and phone, tablet, and desktop widths before calling a screen ready.
- Do update this document when changing approved visual conventions; do not silently create new token values to resolve one-off styling problems.
