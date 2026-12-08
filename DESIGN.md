---
version: alpha
name: Taskmigo
description: Work, made clear. A calm and precise workspace for software teams.
colors:
  light:
    primary: "#4F46E5"
    primary-hover: "#4338CA"
    primary-foreground: "#FFFFFF"
    background: "#FFFFFF"
    surface: "#FAFAFA"
    foreground: "#18181B"
    muted-foreground: "#52525B"
    border: "#E4E4E7"
    input-border: "#85858D"
    accent: "#EEF2FF"
    accent-foreground: "#3730A3"
    destructive: "#B91C1C"
    destructive-foreground: "#FFFFFF"
    success: "#166534"
    success-surface: "#DCFCE7"
    warning: "#92400E"
    warning-surface: "#FEF3C7"
    info: "#1D4ED8"
    info-surface: "#DBEAFE"
    focus: "#4F46E5"
  dark:
    primary: "#A5B4FC"
    primary-hover: "#C7D2FE"
    primary-foreground: "#18181B"
    background: "#18181B"
    surface: "#202023"
    foreground: "#FAFAFA"
    muted-foreground: "#A1A1AA"
    border: "#3F3F46"
    input-border: "#71717A"
    accent: "#312E81"
    accent-foreground: "#E0E7FF"
    destructive: "#FCA5A5"
    destructive-foreground: "#18181B"
    success: "#86EFAC"
    success-surface: "#14532D"
    warning: "#FCD34D"
    warning-surface: "#451A03"
    info: "#BFDBFE"
    info-surface: "#1E3A8A"
    focus: "#A5B4FC"
typography:
  page-title:
    fontFamily: Geist Sans, system-ui, sans-serif
    fontSize: 1.5rem
    fontWeight: 600
    lineHeight: 1.33
    letterSpacing: -0.025em
  section-title:
    fontFamily: Geist Sans, system-ui, sans-serif
    fontSize: 1.125rem
    fontWeight: 600
    lineHeight: 1.5
  body:
    fontFamily: Geist Sans, system-ui, sans-serif
    fontSize: 1rem
    fontWeight: 400
    lineHeight: 1.5
  ui:
    fontFamily: Geist Sans, system-ui, sans-serif
    fontSize: 0.875rem
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: Geist Sans, system-ui, sans-serif
    fontSize: 0.875rem
    fontWeight: 500
    lineHeight: 1.5
  caption:
    fontFamily: Geist Sans, system-ui, sans-serif
    fontSize: 0.75rem
    fontWeight: 400
    lineHeight: 1.5
  code:
    fontFamily: Geist Mono, ui-monospace, monospace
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
  sidebar: 240px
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
    backgroundColor: "{colors.light.primary-hover}"
    textColor: "{colors.light.primary-foreground}"
  button-primary-dark:
    backgroundColor: "{colors.dark.primary}"
    textColor: "{colors.dark.primary-foreground}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    height: "{spacing.control}"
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

Taskmigo is a professional workspace for QC, developers, project managers, business analysts, and product owners to manage work and configure dynamic work item types and templates. The interface should feel calm, direct, compact, and predictable. Prioritize work over decorative dashboards. Make configuration powerful without forcing users to understand its internal architecture for ordinary tasks.

This document defines the visual identity, not the product contract. Taskmigo's authoritative specification and server capabilities govern behavior and permissions. Do not infer unsupported features from visual examples. Use the public `@taskmigo/ui` API built on pinned upstream `@taskmigo/shadcn` primitives and Tailwind CSS v4. Customize the theme, not the primitives. Compose, don't fork. Preserve framework and authentication boundaries.

### Brand direction

**Slogan:** Work, made clear.

**Vision:** Bring clarity to complexity.

**Mission:** Empower teams to work their way, without unnecessary complexity.

Quiet confidence is the visual and verbal personality: calm, precise, approachable and purposeful. Clarity over complexity; flexible, not complicated; less friction, more flow; control with confidence; human by design. Brand supports the experience. It never competes with the task. One workspace, different perspectives, shared clarity. Use work-centric language, role-friendly navigation, progressive disclosure, human-readable terms and shared understanding across disciplines.

Validate changes from the repository root with `npx @google/design.md lint DESIGN.md`. CI runs the same linter with a pinned CLI version.

## Colors

Use zinc neutrals and one indigo interaction accent. Reserve semantic colors for actual outcomes: success, warning, information, and destructive operations. Never communicate state by color alone. Provide a readable status label or icon with accessible text.

Map matching light and dark roles to shadcn CSS variables; all components consume semantic variables rather than literal hex colors. The component tokens above describe the default light appearance unless a dark variant is explicitly named. In dark mode, substitute matching dark semantic roles throughout. Respect system appearance and allow an explicit override when supported. Verify WCAG 2.2 AA contrast for both themes, including focus and control boundaries.

## Typography

Use Geist Sans for the product and Geist Mono for technical identifiers, with system fallbacks. Use 16px for prose and ticket descriptions; 14px for dense controls, tables, and labels; 12px only for supplementary metadata. Keep titles at 24px unless hierarchy requires less. Use tabular numerals for numeric table columns where useful. Permit wrapping and text enlargement; never truncate a critical value without a way to reveal it. Ensure Vietnamese text and diacritics render correctly.

## Layout

Use a 4px-based spacing scale. Prefer native Tailwind breakpoint names and responsive layout primitives over arbitrary breakpoint values. Keep navigation and page actions stable across screens.

- Mobile: full-width ticket list, compact navigation, full-screen ticket detail and creation flows; no forced horizontal page scroll. Provide at least 44px touch targets for interactive actions.
- `md`: collapsible icon sidebar, compact list, stacked details as needed.
- `lg`: persistent sidebar and data table with a consistent page toolbar.
- `xl` and above: optional split-pane details when the viewport has enough usable width; keep the standalone detail route available.

Separate everyday workspace navigation from administration. Display only destinations supported by the product and appropriate to the user's permissions. Use Overview as the signed-in entry, with direct access to Work items, People, Groups and Settings according to backend access. Use Work items as the everyday working view; do not require navigating through an analytics dashboard. A search control in the ticket list searches supported ticket fields; a global search is not implied.

Use a consistent page heading, optional supporting copy, primary action, filters, content, and pagination. Workspace V4 uses a 240px sidebar, 56px collapsed rail, 56px top bar (60px mobile), 32px desktop content padding, 16–24px touch padding, and 56px desktop list rows. Use neutral labels for configurable statuses, not hardcoded workflow colors. The UI calls tickets Work items; types and fields remain configurable. Keep technical authorization and system controls in Settings, and do not show unimplemented destinations. Table columns should prioritize title and status, then type and timestamps as space permits. On small screens, use compact rows with visible labels. Preserve list filters and scroll position when returning from a detail screen where practical.

## Elevation & Depth

Use borders and subtle surface changes as the primary hierarchy. Reserve shadows for floating menus, dialogs and sheets; avoid elevated cards for each table row. Keep overlays visually distinct with a restrained backdrop. Ensure focus remains visible and is restored when an overlay closes.

## Shapes

Use 6px controls, 8px panels, and 12px larger dialogs. Pills are appropriate for compact status labels or avatars, not every action. Use one consistent Lucide icon style; prefer 16px control icons and 20px navigation icons. Icon-only actions need accessible names and tooltips where helpful.

## Motion & Micro-interaction

Use brief transitions for hover, focus, and panel changes. Honor reduced-motion preferences. Do not animate layout changes in ways that interrupt typing, scrolling, or reading. Preserve the visible content when a filter refreshes if possible; avoid flicker. Show progress for asynchronous mutations, prevent accidental duplicate submissions, and display a success state only after a confirmed server response.

## Voice & Content Strategy

Use plain, concise, action-oriented language. Prefer specific verbs such as Create ticket, Save draft, Publish template, and Retire template. Clearly differentiate required fields, validation failures, missing data, permission limitations, and network failures. Never expose raw stack traces. Use localized labels, flexible text containers, and locale-aware dates. Avoid marketing copy inside working screens.

## Components

### Authorization screens

Function first, brand second. On desktop, put the sign-in task in the larger, brighter area, with a 24rem maximum form width, a prominent 40px to 48px functional heading and a quieter supporting brand panel. Keep the slogan smaller and less visually prominent than the sign-in heading. Use abstract, low-contrast workflow motifs only as decoration; never imply unsupported product features.

On mobile and portrait tablets, use a compact tinted brand header with a small motif, then a full-width rounded form surface with generous spacing. Do not squeeze the desktop split into a narrow viewport. Keep primary form controls at least 48px high, using existing Shadcn variants and composition-level sizing, without modifying upstream component source. Preserve the visible labels, error recovery, native submit, password manager compatibility and server-owned CSRF flow. Do not introduce unsupported links or authentication options.

### Application shell

Prefer Sidebar, Sheet, Breadcrumb, Button, Dropdown Menu, Tooltip, and Separator. Use one navigation model across devices. Keep the user account and theme controls accessible. Sidebar visibility is not an authorization boundary.

### Ticket list

Prefer Table, Input, Popover, Select, Badge, and pagination controls. Search by supported title filters; use type scoping, permitted filtering and sorting, and server-provided authorized counts. Never derive global totals from a partially loaded page. Offer skeleton, empty, filtered-empty, error, and permission-appropriate states. Show a clear reset action for active filters. Custom-field filters require a proven compatible query context.

### Ticket detail and creation

Prefer standard form controls, Field, Alert, Dialog or Sheet where appropriate. Create from an active ticket type with its current published template. Render existing tickets using the pinned template version, not the latest version. Render fields by the actual supported data types: STRING, NUMBER, BOOLEAN, DATE, DATETIME, UUID, and ENUM. Treat description, priority, and due date as optional template-defined fields, not built-in fields. Use explicit status labels; do not imply enforced workflow transitions or a fixed status enum. Preserve immutable identities. Submit changed keys only when editing; distinguish clearing an optional value from leaving it unchanged. Use server validation as authoritative.

### Ticket types and template editor

Prefer Table, Tabs, Field, Select, Switch or Checkbox, Alert, and Alert Dialog. Distinguish active and retired ticket types and draft, published, and retired template versions. Show version and lifecycle state prominently. Only drafts allow field-set editing. Preview the form from the current draft without publishing. Warn that publishing affects new tickets and does not rewrite existing ones. Retiring a current version may prevent new tickets; confirm the impact before submission. Preserve published field identities and prohibit changes to their key or data type. Support no generic deletion action.

### Shared feedback

Use inline errors for fields, alerts for recoverable page problems, and toast notifications for confirmed transient outcomes. Provide labeled loading states, clear error recovery, predictable tab order, visible focus, and semantic controls. Confirm high-impact operations; do not use confirmation dialogs for ordinary reversible edits. Use the same primitives and token mapping in administrative surfaces after their capabilities are verified.

## Do's and Don'ts

- Do reuse shadcn primitives and semantic theme variables; do not introduce a competing component system or hardcode palette values in domain components.
- Do keep one primary action per working context; do not fill workspaces with decorative charts, gradients, or oversized headings.
- Do use accessible labels, keyboard interaction, and responsive layouts; do not rely on hover, color, or icons alone.
- Do render dynamic fields using real metadata; do not hardcode sample ticket types, fields, workflow transitions, or unsupported assignment, deletion, or Kanban behavior.
- Do preserve permission-aware results and enforce authorization on the server; do not assume hidden navigation secures an operation.
- Do validate both themes, loading and error states, and phone, tablet, and desktop widths before calling a screen ready.
- Do update this document when changing approved visual conventions; do not silently create new token values to resolve one-off styling problems.
