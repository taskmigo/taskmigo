---
type: Product Specification
title: "Tickets and dynamic fields"
description: "Ticket, Type, Template and shared Field business rules."
tags:
  - ticket
  - field
  - template
---

# Tickets and dynamic fields

## Overview

Tickets represent work. Authorized users create, find, read and update Tickets; authorized managers configure shared Ticket Fields, Ticket Types and Templates. A Type is a stable category of work, its Template is an immutable version of applicable fields, and a registered Field is a reusable definition independent of Type. The business operations below are supported by the current server; the workspace exposes only the subset described as current in [Ticket screens](ticket-screens.md).

## Actors and Permissions

Users may create, find, read or update Tickets only when their effective [access rules](access.md) allow the action and target. Authorized managers configure shared Fields, Types and Templates. Registry and Template operations are business capabilities; the available workspace actions are specified in [Ticket screens](ticket-screens.md).

## Business Model

A registered Field defines stable identity, key, label and value type. A Type owns its Template history. A Template version resolves Field membership, labels and constraints independently of later registry changes. Each Ticket belongs to one Type and retains its original Template.

## Lifecycle

A Field starts ACTIVE and may be archived permanently. A Type starts ACTIVE, can be retired and reactivated; its current Template remains active. A new Template becomes ACTIVE and supersedes the previous version permanently. The detailed transition conditions are defined in the following requirements.

## Functional Requirements

### TKT-FR-011 — Register and manage Fields

- **TKT-FR-011, TKT-DATA-007, TKT-CON-004:** Each Field has a stable identity, unique case-sensitive key, nonblank default label and immutable data type. Keys start with an ASCII letter, continue with letters, digits or underscores and have at most 200 characters; labels have at most 200 characters. Common Ticket attributes and reserved expression words cannot be registered as custom keys.
- **TKT-FR-016–017:** A Field starts ACTIVE. Changing the default label does not change existing Template labels. Archive is terminal and never frees a key for reuse. Existing active and superseded Templates, Tickets, values and query/policy references remain valid. New activation containing an archived Field fails. Concurrent duplicate registration permits at most one success; competing archive and activation must not commit a new Template containing a previously archived Field.
- **TKT-API-009–011:** Authorized managers register, list, inspect, rename and archive Fields. Lists include archived definitions ordered by key, with type, status and query capabilities. Unknown definitions, duplicate keys, invalid input and forbidden transitions fail without changes. No hard delete or reactivation. Archiving does not forbid changing the registry's default label; it remains separate from immutable historical labels.

#### Field constraints

TKT-DATA-005 and TKT-FR-009 define the supported values and optional constraints. A Template may override the label and mark a Field required, but cannot redefine identity or type.

| Type     | Values                     | Optional constraints        |
| -------- | -------------------------- | --------------------------- |
| STRING   | Text                       | Minimum and maximum length  |
| NUMBER   | Number                     | Minimum and maximum value   |
| BOOLEAN  | Yes or No                  | None                        |
| DATE     | Calendar date              | Minimum and maximum date    |
| DATETIME | Date and time              | Minimum and maximum instant |
| UUID     | Unique identifier          | None                        |
| ENUM     | One of the allowed options | Allowed options             |

Reserved keys: id, ticketTypeId, templateVersionId, schemaInstanceId, title, status, createdBy, createdAt, updatedAt, version, customFields, const, if, else, return, in, true, false, null, all, any, none, len, contains.

Reject unsupported constraints, unknown fields, wrong types and absent required values without modifying a Ticket. All range endpoints are inclusive; text length bounds must be nonnegative whole numbers; a lower bound cannot exceed its upper bound. Declared enum options must be nonempty, unique, nonblank stable keys. A Template can contain an ENUM without options; a supplied value cannot pass validation for that snapshot. A later version with options makes valid values available to new Tickets but does not change older snapshots. A required text value is present when supplied as text; nonblank or minimum-length validation is a separate rule. Optional values may be cleared; zero and No are real values, not absent. Do not silently convert incompatible types. See [Ticket screens](ticket-screens.md#tkt-ui-002--create-ticket) for stricter form-level validation and its current limitations.

### TKT-FR-001 — Create and manage Ticket Types

- **TKT-FR-001–002, TKT-CON-002, TKT-DATA-002, TKT-API-005:** A new Type has a unique immutable key, stable identity, nonblank name, ACTIVE status and initial active Template, possibly empty. Creation succeeds as a whole or not at all. Name, status, color and icon may change; key and identity cannot. A RETIRED Type cannot accept new Tickets; existing Tickets remain intact and authorized edits remain possible. An authorized manager can return a retired Type to ACTIVE without creating a new Template. Type lists are ordered by key and include retired Types.

### TKT-FR-003 — Activate and inspect Template versions

- **TKT-FR-003–005, TKT-CON-003, TKT-DATA-003, TKT-API-006–008:** Configure the complete field set using existing ACTIVE Fields once each. The label defaults to the Field's current label; required defaults to false. Activation creates the next positive version and supersedes the previous active version as one action. Exactly one version remains ACTIVE even for a retired Type; previous versions are SUPERSEDED. Each version's membership, resolved labels and rules are immutable. History is readable in ascending version order, including activation and supersession dates. No separate persistent draft, publish, retire or delete action exists for Templates. An authorized manager can activate a version even while its Type is retired; this does not make the Type eligible for new Tickets. There is no business-defined field ordering or default-value rule. The server permits activating an unchanged valid field set. No workspace activation editor is specified on the merged branch.
- An outdated editor cannot overwrite someone else's changes; at most one activation from the same starting version succeeds. Invalid membership or constraints leave all versions unchanged.
- **TKT-FR-006, TKT-CON-007:** Later activation or Type retirement never silently revalidates, migrates or rewrites historical Tickets. An archived Field remains usable in Tickets and current Templates that already reference it, including new Tickets created under an existing active Template, but new Templates cannot include it.

### TKT-FR-018 — Configure Type appearance

**TKT-FR-018, TKT-API-012, TKT-VER-010:** Authorized managers configure a Type's color and icon independently of name, status and Template. Show the current appearance in all referencing Tickets without changing their data or Template. Renaming, retirement and activation preserve appearance. Default is neutral gray and the ticket icon; either property can be reset independently by choosing its default. Available icons: Ticket, Bug, Check square, Book, Document, Flag, Lightbulb, Wrench and Shield. The color must be opaque; it may have a wider gamut than six-digit HEX. Changing the icon alone must not change the color. Invalid changes must not partially save other changes.

Present the Type's name, icon and color in lists, details, creation/type selection and management. Both themes must retain WCAG 2.2 AA contrast; color alone never identifies a Type or workflow state. Unknown or missing appearance uses neutral presentation and the available label; when the Type cannot be resolved, show Unknown type. Do not guess colors from names. See the [design system](../../DESIGN.md) and [Ticket screens](ticket-screens.md).

### TKT-FR-007 — Create a Ticket

- **TKT-FR-007–008, TKT-DATA-001, TKT-DATA-006, TKT-API-001, TKT-API-004:** Creation requires an active Type, its current active Template, nonblank Title and Status and valid custom values. Assign stable Ticket identity, creator, creation and update dates. Ordinary editing cannot change Type, creator or original Template association. Creation against an explicitly expected Template version that is no longer current must fail without creating a Ticket (TKT-FR-008). Creation without an expected version uses the current active Template; the workspace must avoid silent reinterpretation of values collected under an earlier Template. The workspace submits creation against the selected Template version; stale creation fails without silently substituting a new version.

### TKT-FR-009 — Read and update a Ticket

- **TKT-FR-009–010, TKT-API-003, TKT-VER-008:** Authorized users read the exact original Template's field definitions even without separate Template-management access. Editing changes only supplied Title, Status and custom values; unspecified values remain, optional clearing removes the value and required clearing fails. A no-op, including equivalent numeric values or clearing an absent optional value, must not change the Ticket or its update time. Validate before committing changes.
- **TKT-CON-006:** Status is an arbitrary nonblank value, not an enforced workflow or transition graph.

### Finding Tickets

**TKT-FR-012–015, TKT-API-002, TKT-QUAL-002–003:** Type scope, valid filters and permissions determine visible results and counts before paging. Unauthorized or missing targets are not returned or modified. The shared registry defines one stable Field namespace across Types and versions, including archived Fields. Type scope restricts Tickets, not registered Field availability. A Ticket lacking a field or value has an absent value, not zero or empty text; nonempty comparisons, including inequality, do not match absence. Explicit absence comparisons follow [search rules](search.md). A stored empty string is text, not absence.

| Field category            | Comparisons              | Sort |
| ------------------------- | ------------------------ | ---- |
| Text                      | Equal, unequal, contains | Yes  |
| Number, date, date/time   | Equal, unequal, ordered  | Yes  |
| Boolean, identifier, enum | Equal, unequal           | No   |

Every registered Field is potentially absent. Common Ticket identity, Type identity and creator support equality/inequality but not sorting. Title and Status support equality, inequality, containment and sorting; creation and update dates support equality, inequality, ordered comparisons and sorting. Type appearance is not searchable or sortable. Only supported common attributes and registered Fields are searchable. Unsupported fields/operators fail rather than broaden results. Missing values sort last in either direction. See [access](access.md).

## Acceptance Criteria

- **TKT-VER-001–002:** Duplicate Type creation and concurrent activation leave one valid result; invalid and stale selections do not leave partial Types, Templates or Tickets.
- **TKT-VER-003–004:** All seven types obey validation; older Tickets remain readable and editable with their original rules, labels and values.
- **TKT-VER-005–006:** Authorized counts and pages are correct; one registered numeric Field is queryable across Types, versions and archives, including missing-value semantics.
- **TKT-VER-007–008:** Field identity remains stable; archived Fields cannot enter new versions; unchanged Ticket edits preserve data and timestamps.
- **TKT-VER-009–010:** Type lists expose current Templates; appearance and defaults persist across applicable screens and changes, including invalid and denied attempts.

### TKT-AC-001 — Preserve historical fields

**Given** an existing Ticket uses Template version 1 with a populated Field,

**When** an authorized manager activates version 2 without that Field,

**Then** the existing Ticket retains its original Field, value and constraints, while new Tickets use version 2.

### TKT-AC-002 — Reject a stale activation

**Given** two managers start from the same active Template,

**When** one successfully activates a replacement and the other submits from the old version,

**Then** the second activation fails without overwriting the active version or altering historical Tickets.

### TKT-AC-004 — Reject stale Ticket creation

**Given** an authorized creator has selected an active Template and another version becomes current,

**When** creation explicitly expects the earlier version,

**Then** creation fails without a Ticket or partial custom values; it must not fall back to the old snapshot.

### TKT-AC-005 — Preserve values on invalid edit

**Given** a Ticket has a required custom value and optional values including zero or No,

**When** an authorized editor attempts to clear the required value,

**Then** the edit fails atomically and the original values and update time remain unchanged.

## Scope boundaries

Project association, workflow transitions, assignment, comments, attachments, relationships, bulk changes and Ticket deletion are not yet specified. The [approved shared registry and atomic activation decision](https://github.com/taskmigo/taskmigo/issues/342) supersedes the old draft/publish/retire model. No implicit legacy-data conversion. See [Ticket screens](ticket-screens.md) and [workspace setup](workspace.md).
