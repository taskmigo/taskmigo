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

### TICKET-FIELD-FR-0004 — Register and manage Fields

- **TICKET-FIELD-FR-0004, TICKET-FIELD-BR-0003, TICKET-FIELD-BR-0001:** Each Field has a stable identity, unique case-sensitive key, nonblank default label and immutable data type. Keys start with an ASCII letter, continue with letters, digits or underscores and have at most 200 characters; labels have at most 200 characters. Common Ticket attributes and reserved expression words cannot be registered as custom keys.
- **TICKET-FIELD-FR-0005, TICKET-FIELD-FR-0006:** A Field starts ACTIVE. Changing the default label does not change existing Template labels. Archive is terminal and never frees a key for reuse. Existing active and superseded Templates, Tickets, values and query/policy references remain valid. New activation containing an archived Field fails. Concurrent duplicate registration permits at most one success; competing archive and activation must not commit a new Template containing a previously archived Field.
- **TICKET-FIELD-FR-0001, TICKET-FIELD-FR-0002, TICKET-FIELD-FR-0003:** Authorized managers register, list, inspect, rename and archive Fields. Lists include archived definitions ordered by key, with type, status and query capabilities. Unknown definitions, duplicate keys, invalid input and forbidden transitions fail without changes. No hard delete or reactivation. Archiving does not forbid changing the registry's default label; it remains separate from immutable historical labels.

#### Field constraints

**TICKET-FIELD-BR-0002:** The supported values and optional constraints are defined below and in TICKET-FR-0006. A Template may override the label and mark a Field required, but cannot redefine identity or type.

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

Reject unsupported constraints, unknown fields, wrong types and absent required values without modifying a Ticket. All range endpoints are inclusive; text length bounds must be nonnegative whole numbers; text length counts characters as defined in [GENERAL-FR-0001](general.md#general-fr-0001--support-unicode-text); a lower bound cannot exceed its upper bound. Declared enum options must be nonempty, unique, nonblank stable keys. A Template can contain an ENUM without options; a supplied value cannot pass validation for that snapshot. A later version with options makes valid values available to new Tickets but does not change older snapshots. A required text value is present when supplied as text; nonblank or minimum-length validation is a separate rule. Optional values may be cleared; zero and No are real values, not absent. Do not silently convert incompatible types. See [Ticket screens](ticket-screens.md#ticket-ui-0002--create-ticket) for stricter form-level validation and its current limitations.

### TICKET-TYPE-FR-0003 — Create and manage Ticket Types

- **TICKET-TYPE-FR-0003, TICKET-TYPE-FR-0004, TICKET-TYPE-BR-0001, TICKET-TYPE-BR-0002, TICKET-TYPE-FR-0001:** A new Type has a unique immutable key, stable identity, nonblank name, ACTIVE status and initial active Template, possibly empty. Creation succeeds as a whole or not at all. Name, status, color and icon may change; key and identity cannot. A RETIRED Type cannot accept new Tickets; existing Tickets remain intact and authorized edits remain possible. An authorized manager can return a retired Type to ACTIVE without creating a new Template. Type lists are ordered by key and include retired Types.

### TICKET-TEMPLATE-FR-0004 — Activate and inspect Template versions

- **TICKET-TEMPLATE-FR-0004, TICKET-TEMPLATE-FR-0005, TICKET-TEMPLATE-FR-0006, TICKET-TEMPLATE-BR-0001, TICKET-TEMPLATE-BR-0003, TICKET-TEMPLATE-FR-0001, TICKET-TEMPLATE-FR-0002, TICKET-TEMPLATE-FR-0003:** Configure the complete field set using existing ACTIVE Fields once each. The label defaults to the Field's current label; required defaults to false. Activation creates the next positive version and supersedes the previous active version as one action. Exactly one version remains ACTIVE even for a retired Type; previous versions are SUPERSEDED. Each version's membership, resolved labels and rules are immutable. History is readable in ascending version order, including activation and supersession dates. No separate persistent draft, publish, retire or delete action exists for Templates. An authorized manager can activate a version even while its Type is retired; this does not make the Type eligible for new Tickets. There is no business-defined field ordering or default-value rule. The server permits activating an unchanged valid field set. The workspace activation editor requires an explicit change to the complete field set and confirmation. See Ticket screens.
- An outdated editor cannot overwrite someone else's changes; at most one activation from the same starting version succeeds. Invalid membership or constraints leave all versions unchanged.
- **TICKET-TEMPLATE-FR-0007, TICKET-TEMPLATE-BR-0002:** Later activation or Type retirement never silently revalidates, migrates or rewrites historical Tickets. An archived Field remains usable in Tickets and current Templates that already reference it, including new Tickets created under an existing active Template, but new Templates cannot include it.

### TICKET-TYPE-FR-0005 — Configure Type appearance

**TICKET-TYPE-FR-0005, TICKET-TYPE-FR-0002:** Authorized managers configure a Type's color and icon independently of name, status and Template. Show the current appearance in all referencing Tickets without changing their data or Template. Renaming, retirement and activation preserve appearance. Default is neutral gray and the ticket icon; either property can be reset independently by choosing its default. Available icons: Ticket, Bug, Check square, Book, Document, Flag, Lightbulb, Wrench and Shield. The color must be opaque; it may have a wider gamut than six-digit HEX. Changing the icon alone must not change the color. Invalid changes must not partially save other changes.

Present the Type's name, icon and color in lists, details, creation/type selection and management. Both themes must retain WCAG 2.2 AA contrast; color alone never identifies a Type or workflow state. Unknown or missing appearance uses neutral presentation and the available label; when the Type cannot be resolved, show Unknown type. Do not guess colors from names. See the [design system](../../DESIGN.md) and [Ticket screens](ticket-screens.md).

### TICKET-FR-0004 — Create a Ticket

- **TICKET-FR-0004, TICKET-FR-0005, TICKET-BR-0002, TICKET-BR-0003, TICKET-FR-0001, TICKET-FR-0003:** Creation requires an active Type, its current active Template, nonblank Title and Status and valid custom values. Assign stable Ticket identity, creator, creation and update dates. Ordinary editing cannot change Type, creator or original Template association. Creation against an explicitly expected Template version that is no longer current must fail without creating a Ticket (TICKET-FR-0005). Creation without an expected version uses the current active Template; the workspace must avoid silent reinterpretation of values collected under an earlier Template. The workspace submits creation against the selected Template version; stale creation fails without silently substituting a new version.

### TICKET-FR-0006 — Read and update a Ticket

- **TICKET-FR-0006, TICKET-FR-0007, TICKET-FR-0002:** Authorized users read the exact original Template's field definitions even without separate Template-management access. Editing changes only supplied Title, Status and custom values; unspecified values remain, optional clearing removes the value and required clearing fails. A no-op, including equivalent numeric values or clearing an absent optional value, must not change the Ticket or its update time. Validate before committing changes.
- **TICKET-BR-0001:** Status is an arbitrary nonblank value, not an enforced workflow or transition graph.

### Finding Tickets

**TICKET-QUERY-FR-0002, TICKET-QUERY-FR-0003, TICKET-QUERY-FR-0004, TICKET-QUERY-FR-0005, TICKET-QUERY-FR-0001, TICKET-QUERY-BR-0001, TICKET-QUERY-BR-0002:** Type scope, valid filters and permissions determine visible results and counts before paging. Unauthorized or missing targets are not returned or modified. The shared registry defines one stable Field namespace across Types and versions, including archived Fields. Type scope restricts Tickets, not registered Field availability. A Ticket lacking a field or value has an absent value, not zero or empty text; nonempty comparisons, including inequality, do not match absence. Explicit absence comparisons follow [search rules](search.md). A stored empty string is text, not absence.

| Field category            | Comparisons              | Sort |
| ------------------------- | ------------------------ | ---- |
| Text                      | Equal, unequal, contains | Yes  |
| Number, date, date/time   | Equal, unequal, ordered  | Yes  |
| Boolean, identifier, enum | Equal, unequal           | No   |

Every registered Field is potentially absent. Common Ticket identity, Type identity and creator support equality/inequality but not sorting. Title and Status support equality, inequality, containment and sorting; creation and update dates support equality, inequality, ordered comparisons and sorting. Type appearance is not searchable or sortable. Only supported common attributes and registered Fields are searchable. Unsupported fields/operators fail rather than broaden results. Missing values sort last in either direction. See [access](access.md).

## Acceptance Criteria

- **TICKET-TYPE-AC-0003, TICKET-TEMPLATE-AC-0005:** Duplicate Type creation and concurrent activation leave one valid result; invalid and stale selections do not leave partial Types, Templates or Tickets.
- **TICKET-AC-0005, TICKET-AC-0006:** All seven types obey validation; older Tickets remain readable and editable with their original rules, labels and values.
- **TICKET-QUERY-AC-0001, TICKET-QUERY-AC-0002:** Authorized counts and pages are correct; one registered numeric Field is queryable across Types, versions and archives, including missing-value semantics.
- **TICKET-FIELD-AC-0001, TICKET-AC-0007:** Field identity remains stable; archived Fields cannot enter new versions; unchanged Ticket edits preserve data and timestamps.
- **TICKET-TYPE-AC-0004, TICKET-TYPE-AC-0005:** Type lists expose current Templates; appearance and defaults persist across applicable screens and changes, including invalid and denied attempts.

### TICKET-TEMPLATE-AC-0001 — Preserve historical fields

**Given** an existing Ticket uses Template version 1 with a populated Field,

**When** an authorized manager activates version 2 without that Field,

**Then** the existing Ticket retains its original Field, value and constraints, while new Tickets use version 2.

### TICKET-TEMPLATE-AC-0002 — Reject a stale activation

**Given** two managers start from the same active Template,

**When** one successfully activates a replacement and the other submits from the old version,

**Then** the second activation fails without overwriting the active version or altering historical Tickets.

### TICKET-AC-0002 — Reject stale Ticket creation

**Given** an authorized creator has selected an active Template and another version becomes current,

**When** creation explicitly expects the earlier version,

**Then** creation fails without a Ticket or partial custom values; it must not fall back to the old snapshot.

### TICKET-AC-0003 — Preserve values on invalid edit

**Given** a Ticket has a required custom value and optional values including zero or No,

**When** an authorized editor attempts to clear the required value,

**Then** the edit fails atomically and the original values and update time remain unchanged.

## Scope boundaries

Project association, workflow transitions, assignment, comments, attachments, relationships, bulk changes and Ticket deletion are not yet specified. The [approved shared registry and atomic activation decision](https://github.com/taskmigo/taskmigo/issues/342) supersedes the old draft/publish/retire model. No implicit legacy-data conversion. See [Ticket screens](ticket-screens.md) and [workspace setup](workspace.md).
