---
type: Product Specification
title: "People, groups and retention"
description: "User registration, groups, retention and identity privacy."
tags:
  - identity
  - people
  - retention
---

# People, groups and retention

## Overview

People represent workspace identities; Groups organize them in a hierarchy. Authorized managers register Users and Groups, assign access and manage retention. [Access](access.md) owns grant semantics; [Workspace](workspace.md) owns sign-in and installation behavior.

## Actors and Permissions

Authorized managers register Users and Groups, configure retention and replace eligible direct grants. Visibility and mutation restrictions follow [Access control](access.md). The protected System User is never deletable.

## Business Model

Users retain stable identity through their lifecycle. Groups can contain child Groups and contribute Roles. Direct assignments are distinct from inherited access.

## Lifecycle

**ID-DATA-001–002:** User states are ACTIVE, SUSPENDED, DISABLED, RETAINED and TOMBSTONE. Identity remains stable; record first retention and tombstone dates only when applicable. Only ACTIVE Users authenticate.

### Deletion and privacy

**ID-FR-006–011, ID-CON-001–005, ID-DATA-003–004:** The protected System User cannot be deleted regardless of permission. Ordinary deletion, access revocation and required audit succeed or fail together. Zero-day retention immediately produces TOMBSTONE, without synthetic RETAINED state or retention date. Positive duration sets RETAINED, records initial retention time, revokes direct Role/Statement grants, memberships and sessions, and retains identifying profile data during retention. RETAINED and TOMBSTONE are not editable; repeated deletion and direct grant replacement for a retained User fail.

At expiration, terminal TOMBSTONE erases username, names, emails and credentials and removes remaining access, while retaining stable identity and lifecycle dates and preserving Ticket/Audit relationships. Scrub identifying historical values under [Audit](audit.md). Revoked access cannot be recreated by stale or concurrent sign-in/session changes (ID-FR-014, ID-QUAL-001–004).

**ID-FR-012–013:** Evaluate eligibility on the hourly processing cycle using current effective retention. A retained User is eligible when elapsed time since first retention is at least the effective duration; changing the setting never resets the original retention date. A failed cleanup cannot commit partial tombstone or prevent independent eligible Users from being processed. Concurrent cleanup cannot repeat conflicting changes.

## Business Rules

### Configuration and visibility

**ID-FR-015–017, ID-API-006, ID-DATA-006:** Default retention is 30 days. Authorized managers change it to a whole nonnegative number of 24-hour days; equivalent one-day duration is accepted; fractional, sub-day or negative input fails. Omitted changes leave previous setting unchanged; unknown or invalid settings do not save. Use the effective setting at the next expiry cycle. Exclude TOMBSTONE from ordinary lists and lookups. RETAINED visibility depends on permission, not a blanket operator exemption. The installed Administrator rule excludes the protected System User from People, while System Operator may see it; [search](search.md) applies to authorized totals/results.

## Functional Requirements

### ID-FR-001 — Register a User

**Actor:** An authorized manager.

**Preconditions:** A nonblank username, first and last name; valid emails if supplied; existing referenced Roles and Groups.

**Business rules (ID-FR-001–003, ID-API-001–002):** Reject the reserved username system. Trim names and username, normalize email addresses by trimming and lowercasing, remove duplicates and derive display name from the profile names. Validate all initial associations; failure leaves no User, partial assignment or successful creation audit. Registration does not provide sign-in credentials. Current registration assigns only the selected associations; omitted selections are empty.

**Expected outcome:** One ACTIVE User with stable identity and the requested valid initial assignments.

Automatic Global membership is an approved pending change tracked in [#453](https://github.com/taskmigo/taskmigo/issues/453); it is not yet part of the integrated registration behavior.

### ID-FR-004 — Create and list Groups

- **ID-FR-004, ID-API-005, ID-DATA-005:** An authorized manager creates a Group with stable identity, unique nonblank code, nonblank display name, optional description and optional child Groups and Roles. Parent-to-child relationships are directed and acyclic. Unknown references, duplicate code or invalid hierarchy prevent creation and partial assignments. Authorized lists expose the hierarchy.

### ID-FR-005 — Replace direct Statements

- **ID-FR-005, ID-API-004:** An authorized manager replaces an eligible User's complete direct Statement set with valid existing Statements. An empty replacement removes direct Statements only; Role and Group associations and inherited grants remain unchanged. Unknown references or an ineligible target prevent any change. No generic profile/status edit, Group edit/delete, User restore or new status-transition operation is promised.

## User Experience

### ID-UI-001 — People

Team > People displays display name, username and state in a paginated list. Existing view is read-only with 20 entries per page, result count and Previous/Next. Use aligned desktop columns, compact stacked rows, readable state labels and clear loading/empty/error/denied states with retry. Registration, deletion and direct-grant management are not exposed here; their screen designs are tracked in [#447](https://github.com/taskmigo/taskmigo/issues/447).

### ID-UI-002 — Groups

Team > Groups lists names, codes and descriptions with the same pagination. The current view does not expand nested children. No visual hierarchy editor is implied by the approved business hierarchy. Creation and hierarchy visibility are tracked in [#448](https://github.com/taskmigo/taskmigo/issues/448); generic Group editing is not specified. Use the same list feedback and responsive behavior.

### ID-UI-003 — Configuration

Settings presents application configuration including effective retention. Existing view is read-only: a User retention card shows the effective day duration (for example P30D). An authorized retention-edit screen is pending design in [#450](https://github.com/taskmigo/taskmigo/issues/450); it is not a current workspace action. No separate canonical screenshot exists for these routes.

Use [shared visual rules](../../DESIGN.md) and [workspace navigation](workspace.md).

## Acceptance Criteria

ID-VER-001–006: Verify normalization, reserved identity, atomic associations, hierarchy, immediate versus retained deletion, immutable retained state, expired/unexpired cleanup, concurrent operations, anonymized history, revoked access, authorized visibility and default/changed/invalid retention. Invalid associations and unauthorized deletion leave no partial records or disclosures.

### ID-AC-001 — Delete with zero retention

**Given** an eligible User and a zero-day retention setting,

**When** an authorized manager deletes the User,

**Then** the User immediately becomes TOMBSTONE, loses access and identifying information, and retains stable historical identity without an intermediate retention timestamp.

### ID-AC-003 — Reject invalid initial assignments

**Given** an authorized manager supplies valid User details but an unknown Role or Group,

**When** registration is submitted,

**Then** no User or partial initial assignments are created and no successful creation audit is recorded.

### ID-AC-004 — Expire retention without resetting its start

**Given** a User was retained with a positive duration and the effective duration is shortened,

**When** the next cleanup evaluates that User at or after the new expiration threshold,

**Then** the User becomes TOMBSTONE once, identifying information is erased and stable historical identity remains.
