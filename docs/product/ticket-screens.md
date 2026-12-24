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

### TICKET-UI-0001 — Ticket list

Enter Tickets from workspace navigation. The heading and primary Create ticket action share the top area. The action appears when an active Type with a current Template is available; it is not a guarantee of permission to create. The server still authorizes creation. Below, show only Filter, Sort and Columns controls and the result count. Each opens its own compact, non-modal popup, without changing the table layout. Filter offers Basic (title contains, Type selection including retired Types, exact Status; trim text inputs) and Expression modes. Only the selected, applied mode determines the filter; preserve each mode's entered values when switching, without automatically converting or combining modes. Expression displays syntax colors for references, operators, literals, calls and comments as the user types, including incomplete drafts. Highlighting does not indicate validity or restrict editing. Expression offers field and operator completions for the permitted Ticket list, validation diagnostics on hover or tap of source-located errors when available, and a read-only logical preview directly below the editor when representable. Use compact validation icons beside the expression label without reserving space for diagnostics; show unlocated errors only when present. Keep logical groups clearly separated with AND/OR labels and omit redundant explanations. Distinguish checking, valid, invalid and unavailable states; support keyboard and pointer completion in a popup anchored at the active caret, including multiline and wrapped expressions. The popup follows the visible caret when scrolling or resizing, flips when space is limited, and does not reflow the Filter popup. Escape dismisses suggestions without closing Filter; selecting a suggestion preserves focus in the editor. Apply in Expression mode requires current server validation, and the search validates again. Valid expressions remain usable when the tree cannot represent them. Support registered active and archived Fields independent of Type scope and distinguish empty text, zero, No and absence. Sort independently accepts distinct sortable fields in ascending or descending priority, with reordering and removal; default to Updated newest. Filter and Sort Apply execute the selected draft, return to page 1 on success, and preserve previous applied results and draft on failure. Cancel or outside dismissal discards the draft; Reset clears filter criteria or restores default sorting in the draft until applied. Indicate applied filter and sort state on the corresponding controls. Analysis failure offers retry. Columns presents labelled checkboxes that immediately toggle Status, Type and Updated in both desktop table and compact rows. Title is checked and locked; the open action is always visible. Reset restores the default columns. Persist column choices per signed-in user on the same browser; hiding a column never changes the query or order. Use compact, neutral popup headers, a segmented mode selector, compact horizontal sort rules with accessible direction and removal controls, and bounded scrolling fitting the viewport. Use semantic colors in both themes. Desktop uses an aligned toolbar and accent table header; compact layouts keep all three toolbar controls on one equal-width row above the count and compact Ticket rows. There is no standalone search input, editable visual builder, saved view or page-size chooser. Dates display in UTC. Type uses readable label, icon and configured color; Status uses a neutral label. Open a Ticket by title or row action. Show authorized pagination with 20 Tickets per page, the displayed range and total, Previous/Next disabled at the boundaries; reset page on filter or sort changes. Distinguish loading, empty results with clear-filter action, and failed loading with retry. Independent Type metadata failure must not masquerade as an empty Type registry; [#455](https://github.com/taskmigo/taskmigo/issues/455) tracks this gap. Apply the shared [search pagination rules](search.md); an empty later Ticket page offers Previous and First page without clearing applied filters or sorting. Shared-list recovery remains tracked in [#456](https://github.com/taskmigo/taskmigo/issues/456).

Visual: [desktop](../design/screens/work-items/desktop-light.webp), [dark](../design/screens/work-items/desktop-dark.webp), [mobile](../design/screens/work-items/mobile-light.webp).

### TICKET-UI-0002 — Create Ticket

Show the back-to-Tickets action and keep heading and Create/Cancel actions together, wrapping at small widths. Use a full-width Title above the same responsive Description and Properties layout as [Ticket detail](#ticket-ui-0003--ticket-detail). Properties contains editable Type, Status and other non-Description fields. Before a Type is selected, or when the selected Template has no Description, Properties uses the full width. Description uses visual and Markdown modes that preserve unsupported source as text. Both modes start with a compact editing area that expands and contracts with the content, without a viewport-height minimum or separate vertical editor scrollbar. The Description label, live character count and Visual/Markdown switch share a single editor header; keep the switch visible when scrolling through the editor. On mobile, stack the label and count at the left and show two accessible icon-only mode controls at the right of the same header row; retain visible mode labels on wider screens. The count reflects the Markdown source in both modes and counts characters as defined in [GENERAL-FR-0001](general.md#general-fr-0001--support-unicode-text). In visual mode, an empty document shows an inline hint to type a slash; typing a slash at the start of an otherwise empty paragraph opens searchable block commands. Selecting text exposes inline formatting and a contextual Block commands menu, accessible by keyboard and touch. Markdown mode uses a source-editing placeholder and does not show visual commands. Existing plain text, headings, lists, quotes and fenced code remain editable; commands are limited to supported Markdown representations. Top-level block duplication, removal and moving up or down preserve the surrounding content. Undo and redo remain available. Do not expose a permanently visible formatting toolbar. Other fields use labeled number, date and date/time inputs, a Yes/No selection, an ENUM selection limited to the declared options, a searchable multiple selection with removable choices for a Multiple ENUM, and text inputs for STRING and UUID. Required values are enforced; new or changed required text rejects blank text. Display applicable length and range restrictions through the field controls; business validation remains authoritative. Creation uses the selected Template version and fails if it has become stale rather than silently substituting a newer version. A change of Type clears previous Description and other Type-specific values. Only eligible active Types appear; selecting a Type uses its applicable fields. Show Type appearance without inventing workflow colors.

Show loading, unavailable Types, validation and failed submission feedback near the actions. Create is disabled until an eligible Type is selected and Title and Status have a value, and during submission. Preserve input on failure; after confirmed creation return to the Ticket list. Cancel leaves no Ticket. Distinguish a failed Type load with retry from the absence of eligible Types. Do not promise attachments or persistent drafts. Compact screens stack without horizontal scrolling.

Visual: [desktop](../design/screens/create-work-item/desktop-light.webp), [mobile](../design/screens/create-work-item/mobile-light.webp), [Type selection](../design/screens/ticket-type-selection/desktop-light.webp).

### TICKET-UI-0003 — Ticket detail

Show the persisted Ticket title as the current breadcrumb after Tickets. While the Ticket is loading, show a skeleton in place of its title; when unavailable, use a generic Ticket label. After a confirmed title change, show the saved title. Open Ticket detail in read-only mode by default; no editable fields or Save/Cancel actions appear until the user selects Edit ticket. Show the back-to-Tickets action, title and Edit ticket action above the full-width workspace. Display Type, neutral Status and other historical Template fields in a bordered Properties panel; show formatted CommonMark and GFM Description in its own panel when defined by the Template. Read-only descriptions have no editing surface. Raw HTML is displayed as text, unsafe links are not actionable, and image references are shown as text or links without automatic remote requests. Both panels have matching borders and a neutral surface distinct from the page background. On wide desktop, Description occupies two-thirds and Properties one-third of the available content width, with aligned top edges. Short Description fills the height of Properties; long Description grows without stretching Properties. Keep Properties visible below the workspace header during scrolling, with internal scrolling only if necessary to fit the viewport. On compact screens stack Properties above Description with natural content height and no sticky positioning. Without Description, use the full width for Properties without an empty panel. Read the pinned Template, not the current Type Template. Show Field and option labels in the reader's language with the English label of the same Template as fallback, and show every choice of a Multiple ENUM as its own label. Missing values display an em dash; zero and Boolean true/false remain distinguishable. Failed, missing or denied loads show Unable to load ticket with retry without exposing unauthorized information. A failed independent Type metadata load currently falls back to Unknown type; the Ticket remains readable without inventing metadata.

Visual: [desktop](../design/screens/ticket-detail/desktop-light.webp), [mobile](../design/screens/ticket-detail/mobile-light.webp).

### TICKET-UI-0004 — Edit Ticket

Edit ticket opens an in-place form on Ticket detail. Show Edit ticket, Cancel and Save changes above the editable Title and the same responsive Description and Properties layout. Populate the original Template's fields with their saved values and use the typed controls and validation described in [Create Ticket](#ticket-ui-0002--create-ticket). Type remains visible and read-only. A user may change Title, Status and custom values only as authorized by [TICKET-FR-0006](tickets.md#ticket-fr-0006--read-and-update-a-ticket). Cancel discards unsaved changes; saving unchanged values returns to detail without modifying the Ticket. Disable form changes and repeated submission while saving. On failure, including denied updates, show an error near the actions and retain input for correction; do not claim success. After confirmed save, return to detail and reload persisted values. Clearing an optional value removes it; leaving a value unchanged preserves it, including zero and No.

Visual: [desktop](../design/screens/ticket-edit/desktop-light.webp), [dark](../design/screens/ticket-edit/desktop-dark.webp), [mobile](../design/screens/ticket-edit/mobile-light.webp).

### TICKET-UI-0005 — Ticket history

Ticket detail shows History below Description in the main column; on compact screens the order is title, Properties, Description, then History. History lists recorded events newest first, ten per page, with numbered page controls aligned to the bottom right and Previous and Next. Each event shows its operation, actor, time and number of changes. Selecting an event opens its details inline and closes any other open event; changing the page closes the open event. A short value change reads before → after. An absent value is labelled Not set and is distinct from empty text, 0 and false. Long or multiline text shows a unified line diff that marks additions and deletions without color alone, folds unchanged context behind a control that reveals it, reports a whitespace-only change, and offers the complete before and after values. Text too large to compare shows the complete values with an explanation. Show distinct loading, empty, denied and failure states; denied covers both a forbidden and an unknown Ticket. The section never requires horizontal scrolling. Access and content follow [AUDIT-FR-0012](audit.md#audit-fr-0012--browse-ticket-audit-history); the user interface adds no authorization decision of its own. A mockup is in [#569](https://github.com/taskmigo/taskmigo/issues/569); no canonical screenshot exists yet.

### TICKET-TYPE-UI-0001 — Ticket Type and appearance

Both administration lists show the number of matching records. Filter by Name or Key text and exact Status, and by exact Data type for Fields. Sort by any listed property, with ascending Key as the default and tie-breaker. Apply commits a draft, Cancel discards it and Reset restores defaults. Clear filters from an empty search. Keep Name visible as a keyboard-accessible link. Columns can hide the other properties. Compact screens initially omit Key and keep Filter, Sort and Columns together. Keep choices on return, with separate compact and wide column preferences. Active has a green badge and retired or archived entries have neutral badges. Show loading and retry states without exposing stale results after access is denied.

Settings lists Types with Name (configured color/icon), Key and Status; selecting Name opens Ticket type. Create ticket type opens a form with required Key and Name, and optional selection of existing active registered Fields for the initial Template. A Field may be selected once; archived Fields cannot be added. Initial selections default to the registry labels and optional status; managers may override the labels, required flag and supported constraints using the same configuration controls as new versions. An empty initial Template is permitted and explicitly described. Show registry loading and failure independently, with retry; an unavailable registry is not an empty registry. Cancel creates nothing; failed creation retains input and explains denied or conflicting changes. After confirmed creation, open the new Type detail. Disable repeated submission while pending.

The detail identity header shows the configured icon, name, key and confirmed lifecycle state. The Properties panel displays the immutable Key as a locked value and editable Name and Status. Save changes submits only changed metadata; cancel discards local changes. Confirm retirement in a dialog before saving, explaining that new Tickets cannot use a retired Type and existing Tickets remain intact. A retired Type may be reactivated. Failed changes retain inputs, and a successful change shows confirmed state. No hard deletion is exposed. Keep the form and actions accessible and responsive, with stacked fields on compact screens.

Appearance is a bordered section beside Properties on wide screens and below it on compact screens, with Color, Icon and a live Type badge. Save appearance is enabled only for a valid changed selection. Reset appearance sets both defaults locally; Save confirms the change. The color chooser offers named presets, adjustable color controls, a six-digit HEX input, and Light/Dark badge previews. If a wide-gamut color has no exact HEX equivalent, explain that and preserve it until the user deliberately chooses a replacement. Icon selection does not alter that color. Failed saves retain values; confirmed save shows Appearance saved. Type detail has General and Templates tabs. General contains Properties and Appearance. Templates opens the active snapshot by default; selecting a version in the newest-first history displays its immutable details alongside the history on wide screens or beneath it on compact screens. Create new version opens a dedicated editor from the active snapshot. Switching tabs preserves unsaved changes.

Visual: [Type list](../design/screens/ticket-types/desktop-light.webp), [appearance](../design/screens/ticket-type-appearance/desktop-light.webp), [color chooser](../design/screens/ticket-type-color-picker/desktop-dark.webp).

### TICKET-FIELD-UI-0001 — Field registry and Template history

Settings shows a nonpaginated Field list ordered by Key by default (Name, Key, Data type, Status), including archived definitions. Select Name to inspect a Field. Create ticket field opens Properties with required Key, Data type and English Field label, and optional translations; explain that Key and Data type cannot change. Cancel creates nothing. After confirmed creation, open the Field detail. Validation follows [TICKET-FIELD-FR-0004](tickets.md#ticket-field-fr-0004--register-and-manage-fields). Failed creation retains input and explains rejected or denied changes; prevent repeated submission while pending.

Field detail opens with an identity header showing the type icon, label, key and confirmed status, with Archive beside it. Properties displays the editable English label, translations and the immutable Key and Data type as locked values. Save changes updates only changed labels; cancel discards local changes. Archived Fields can be relabeled. In a separate panel, display supported query operators, sorting and absence capability from the registered definition. Failed saves retain input; successful saves show confirmed state. An active Field offers a destructive Archive action with confirmation explaining that archiving is irreversible and existing Tickets and Templates are preserved. Cancel leaves persisted data unchanged; confirmation archives only the Field and does not save unsaved labels. Prevent conflicting or repeated changes while pending and retain input with feedback on failure. Template version inspection uses the historical resolved labels and constraints; no hard deletion or reactivation is exposed.

Type detail shows nonpaginated version history, with immutable detail and a new-version editor. Use aligned desktop columns, compact stacked rows, wrapping values and shared loading, empty and failure feedback. Version detail shows status, activation and supersession dates, field labels, keys, types, required status and constraints. New-version editing starts with the current snapshot; existing labels and rules are preserved. Select active registered fields once each, configure contextual labels, required flags and constraints permitted by the field type, and remove fields explicitly. Archived or unavailable members are marked and block activation until removed. Empty field sets are permitted. The builder separates membership from a single selected Field properties inspector. Add field opens a dialog that searches active registered Fields by key or label and adds any number of them at once; searching never drops a selection. Membership rows show the type icon, label, key, type and requirement, and mark added and modified Fields. Edit rules with a required toggle and type-specific controls. ENUM rules add a multiple-selection toggle and a list of options with a key and an English label; published keys are locked, and entering a key that was published before offers to reuse that option. On wide screens the inspector is beside the list; on compact screens selecting a Field opens a bottom sheet. Closing the sheet retains the draft. Invalid or unavailable Fields remain visible in the membership list. An Unsaved mark and a count of added, modified and removed Fields summarize the draft. Review changes opens a bounded confirmation dialog, a bottom sheet on compact screens, with added, removed and modified Fields and property-level before/after values, including each changed language and option. Unchanged or invalid sets cannot be activated; activation requires explicit confirmation and cancel makes no change. Retain edits on failure. On a conflict or uncertain outcome, refresh the current version and show it for review without silently merging or replacing the draft. The manager must explicitly accept the reviewed version as the new base before attempting activation again. A successful activation displays confirmed history and version detail. Use the same property-level comparison when reviewing a stale base. Keep the list, inspector, review dialog, values and actions accessible without horizontal overflow.

Visual: [Field list](../design/screens/ticket-fields/desktop-light.webp), [registration](../design/screens/ticket-field-create/desktop-light.webp), [properties](../design/screens/ticket-field-detail/desktop-light.webp).

### TICKET-FIELD-UI-0002 — Translations

Forms show only the mandatory English label and one Translations entry with the number of languages that have been started, so their size does not depend on how many languages the product supports. Manage opens a wide side panel, full screen on compact devices. It edits one language at a time: the Field label and, for an ENUM in a Template, every option label, each beside its English text and option key. A list of languages, written in their own names, offers search and All, Incomplete and Complete filters and shows each language's completion; on compact screens it opens as a separate step. Show progress for the selected language, mark a missing translation as using the English fallback, and reject texts that are too long with the language and label named. Switching language keeps entered texts. Done hands the texts to the enclosing form without saving them; Cancel, Escape and Close drop only the edits made in the panel, and pressing outside does not close it. Focus returns to Manage.

## Acceptance Criteria

Use primary emphasis for the main action, neutral data surfaces and destructive treatment for irreversible actions. Color never carries meaning alone. Both themes retain readable contrast and visible focus. Labels, errors and required fields are accessible; touch actions remain usable, long values wrap and no horizontal page overflow occurs. Evaluate desktop 1440 × 900 and 1920 × 1080, landscape tablet 1194 × 834, portrait tablet 834 × 1194 and mobile 390 × 844. Verify applicable success, invalid, denied, canceled, empty and failed cases without corrupting data or history.

### TICKET-AC-0001 — Failed Ticket submission

**Given** an authorized user has entered values for an eligible Type,

**When** creation fails validation,

**Then** no Ticket is created, feedback explains the failure and the entered values remain available for correction.

### TICKET-TEMPLATE-AC-0003 — Read historical Ticket fields

**Given** a Ticket is pinned to an older Template containing a populated Field omitted from the current Template,

**When** an authorized reader opens its detail,

**Then** the historical label and value appear from the original Template and an absent value is not confused with zero or No.

### TICKET-TYPE-AC-0001 — Cancel an unsaved appearance change

**Given** a Type has saved appearance and a manager makes a local color or icon selection,

**When** the manager leaves without saving,

**Then** the persisted appearance is unchanged and other referencing Tickets retain it.

### TICKET-TEMPLATE-AC-0004 — Edit a historical Ticket

**Given** an authorized editor opens a Ticket using an older Template with saved values,

**When** the editor changes the Title, clears an optional value and saves,

**Then** the original Template and unchanged values remain intact, the optional value is absent and reopening shows the confirmed Title.

### TICKET-AC-0004 — Cancel or reject an edit

**Given** a Ticket has saved values,

**When** the editor cancels a changed form or an attempted update is denied,

**Then** no change is persisted; cancellation returns to detail, and a denied submission displays failure without discarding the entered values.

### TICKET-TYPE-AC-0002 — Manage a Ticket Type

**Given** an authorized manager has created a Type with an initial Template,

**When** the manager renames it, confirms retirement and subsequently reactivates it,

**Then** its key, identity, appearance and Template remain unchanged, new Ticket creation is unavailable while retired, and existing Tickets remain readable. A denied or conflicting change retains form input without claiming success.
