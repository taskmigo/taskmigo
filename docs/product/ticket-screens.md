---
type: UI Specification
title: "Ticket screens"
description: "Ticket management screen layout, interactions and visual requirements."
tags:
  - ticket
  - ui
  - workspace
---

# Ticket screens

## Overview

Companion to [Tickets](tickets.md). The [design system](../../DESIGN.md) owns the common palette, typography, icon vocabulary, control geometry, contrast and responsive rules. [Approved visual references](../design/README.md) are rendered screens, not invented designs.

## User Experience

### TKT-UI-001 — Ticket list

Enter Tickets from workspace navigation. The heading and primary Create ticket action share the top area. The action appears when an active Type with a current Template is available; it is not a guarantee of permission to create. The server still authorizes creation. Below, show title search (contains), Type selection (All types includes retired Types), exact Status filter and sorting (Updated: newest by default, Updated: oldest, Title: A–Z). Combine the filters; trim search and status input. There is no custom-field filter, multi-sort or page-size chooser in this view. Desktop uses an aligned toolbar and table; compact layouts place search and sort on full-width rows around two equal filter columns and show compact Ticket rows. Desktop columns are Title, Status, Type, Updated and open action; compact rows retain the same information. Dates display in UTC. Type uses readable label, icon and configured color; Status uses a neutral label. Open a Ticket by title or row action. Show authorized pagination with 20 Tickets per page, the displayed range and total, Previous/Next disabled at the boundaries; reset page on filter or sort changes. Distinguish loading, empty results with clear-filter action, and failed loading with retry. Independent Type metadata failure must not masquerade as an empty Type registry; [#455](https://github.com/taskmigo/taskmigo/issues/455) tracks this gap. Apply the shared [search pagination rules](search.md); [#456](https://github.com/taskmigo/taskmigo/issues/456) tracks empty later-page recovery.

Visual: [desktop](../design/screens/work-items/desktop-light.webp), [dark](../design/screens/work-items/desktop-dark.webp), [mobile](../design/screens/work-items/mobile-light.webp).

### TKT-UI-002 — Create Ticket

Keep heading and Create/Cancel actions together, wrapping at small widths. Use available workspace width: full-width Title; Type and Status side by side when possible; additional fields in a responsive grid. Description editor uses remaining width below metadata, with visual and Markdown modes that preserve unsupported source as text. Other fields use labeled number, date and date/time inputs, a Yes/No selection, and text inputs for remaining types (including UUID and ENUM). Required values are enforced; required Description additionally rejects blank text. The current form does not expose enum choices or all Template constraint boundaries; business validation still applies. The selected Template version must not be silently replaced while entering values; typed controls, stale creation and load-error recovery are tracked in [#442](https://github.com/taskmigo/taskmigo/issues/442). A change of Type clears previous Description and other Type-specific values. Only eligible active Types appear; selecting a Type uses its applicable fields. Show Type appearance without inventing workflow colors.

Show loading, unavailable Types, validation and failed submission feedback. Create is disabled until an eligible Type is selected and during submission. Preserve input on failure; after confirmed creation return to the Ticket list. Cancel leaves no Ticket. The view currently conflates a failed Type load with no active Types; this is a known gap, not a change to the intended failure semantics. Do not promise attachments or persistent drafts. Compact screens stack without horizontal scrolling.

Visual: [desktop](../design/screens/create-work-item/desktop-light.webp), [mobile](../design/screens/create-work-item/mobile-light.webp), [Type selection](../design/screens/ticket-type-selection/desktop-light.webp).

### TKT-UI-003 — Ticket detail

Show the back-to-Tickets action, title, neutral Status badge and Type badge, then a bordered Details panel within a narrower content column. The panel uses two columns when space permits and one on compact screens; Description spans the panel and displays formatted text. Read the pinned Template, not the current Type Template. Missing values display an em dash; zero and Boolean true/false remain distinguishable. Failed, missing or denied loads show Unable to load ticket with retry without exposing unauthorized information. There is no Edit action yet; [#442](https://github.com/taskmigo/taskmigo/issues/442) tracks the approved editing flow. A failed independent Type metadata load currently falls back to Unknown type; the Ticket remains readable without inventing metadata.

Current visual: [desktop](../design/screens/ticket-detail/desktop-light.webp), [mobile](../design/screens/ticket-detail/mobile-light.webp).

### TKT-UI-004 — Ticket Type and appearance

Settings lists Types with Name (configured color/icon), Key and Status; selecting Name opens Ticket type. Appearance is a bordered section with a live Type badge, Color and Icon side by side on wide screens and stacked on compact screens. Save appearance is enabled only for a valid changed selection. Reset appearance sets both defaults locally; Save confirms the change. The color chooser offers named presets, adjustable color controls, a six-digit HEX input, and Light/Dark badge previews. If a wide-gamut color has no exact HEX equivalent, explain that and preserve it until the user deliberately chooses a replacement. Icon selection does not alter that color. Failed saves retain values; confirmed save shows Appearance saved. Below, Templates lists Version, Status and Activated in a read-only table. No Type creation, rename, retirement or Template field inspection controls are currently exposed; [#444](https://github.com/taskmigo/taskmigo/issues/444) tracks the approved management flow.

Visual: [Type list](../design/screens/ticket-types/desktop-light.webp), [appearance](../design/screens/ticket-type-appearance/desktop-light.webp), [color chooser](../design/screens/ticket-type-color-picker/desktop-dark.webp).

### TKT-UI-005 — Field registry and Template history

Settings shows a nonpaginated read-only Field list (Name, Data type, Status), including archived definitions. Type detail shows nonpaginated version history, without version detail or builder. Use aligned desktop columns, compact stacked rows and shared loading, empty and failure feedback. No individual approved Field-list screenshot exists. Field management and version inspection are tracked in [#444](https://github.com/taskmigo/taskmigo/issues/444).

## Acceptance Criteria

Use primary emphasis for the main action, neutral data surfaces and destructive treatment for irreversible actions. Color never carries meaning alone. Both themes retain readable contrast and visible focus. Labels, errors and required fields are accessible; touch actions remain usable, long values wrap and no horizontal page overflow occurs. Evaluate desktop 1440 × 900 and 1920 × 1080, landscape tablet 1194 × 834, portrait tablet 834 × 1194 and mobile 390 × 844. Verify applicable success, invalid, denied, canceled, empty and failed cases without corrupting data or history.

### TKT-AC-003 — Failed Ticket submission

**Given** an authorized user has entered values for an eligible Type,

**When** creation fails validation,

**Then** no Ticket is created, feedback explains the failure and the entered values remain available for correction.

### TKT-AC-006 — Read historical Ticket fields

**Given** a Ticket is pinned to an older Template containing a populated Field omitted from the current Template,

**When** an authorized reader opens its detail,

**Then** the historical label and value appear from the original Template and an absent value is not confused with zero or No.

### TKT-AC-007 — Cancel an unsaved appearance change

**Given** a Type has saved appearance and a manager makes a local color or icon selection,

**When** the manager leaves without saving,

**Then** the persisted appearance is unchanged and other referencing Tickets retain it.
