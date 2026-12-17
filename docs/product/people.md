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

**USER-BR-0001, USER-BR-0002:** User states are ACTIVE, SUSPENDED, DISABLED, RETAINED and TOMBSTONE. Identity remains stable; record first retention and tombstone dates only when applicable. Only ACTIVE Users authenticate.

### Deletion and privacy

**USER-BR-0003:** A User cannot delete the account they are signed in with. This applies to every route to deletion, not only the screen.

**USER-RETENTION-FR-0002, USER-RETENTION-FR-0003, USER-RETENTION-FR-0004, USER-RETENTION-FR-0005, USER-RETENTION-FR-0006, USER-RETENTION-FR-0007, USER-RETENTION-BR-0001, USER-RETENTION-BR-0002, USER-RETENTION-BR-0003, USER-RETENTION-BR-0004, USER-RETENTION-BR-0005, USER-RETENTION-BR-0006, USER-RETENTION-BR-0007:** The protected System User cannot be deleted regardless of permission. Ordinary deletion, access revocation and required audit succeed or fail together. Zero-day retention immediately produces TOMBSTONE, without synthetic RETAINED state or retention date. Positive duration sets RETAINED, records initial retention time, revokes direct Role/Statement grants, memberships and sessions, and retains identifying profile data during retention. RETAINED and TOMBSTONE are not editable; repeated deletion and direct grant replacement for a retained User fail.

**USER-RETENTION-FR-0010, USER-RETENTION-BR-0009, USER-RETENTION-BR-0010, USER-RETENTION-BR-0011, USER-RETENTION-BR-0012:** At expiration, terminal TOMBSTONE erases username, names, emails and credentials and removes remaining access, while retaining stable identity and lifecycle dates and preserving Ticket/Audit relationships. Scrub identifying historical values under [Audit](audit.md). Revoked access cannot be recreated by stale or concurrent sign-in/session changes (USER-RETENTION-FR-0010, USER-RETENTION-BR-0009, USER-RETENTION-BR-0010, USER-RETENTION-BR-0011, USER-RETENTION-BR-0012).

**USER-RETENTION-FR-0008, USER-RETENTION-FR-0009:** Evaluate eligibility on the hourly processing cycle using current effective retention. A retained User is eligible when elapsed time since first retention is at least the effective duration; changing the setting never resets the original retention date. A failed cleanup cannot commit partial tombstone or prevent independent eligible Users from being processed. Concurrent cleanup cannot repeat conflicting changes.

## Business Rules

### Configuration and visibility

**USER-RETENTION-FR-0011, USER-RETENTION-FR-0012, USER-RETENTION-FR-0013, USER-RETENTION-FR-0001, USER-RETENTION-BR-0008:** Default retention is 30 days. Authorized managers change it to a whole nonnegative number of 24-hour days; equivalent one-day duration is accepted; fractional, sub-day or negative input fails. Omitted changes leave previous setting unchanged; unknown or invalid settings do not save. Use the effective setting at the next expiry cycle. Exclude TOMBSTONE from ordinary lists and lookups. RETAINED visibility depends on permission, not a blanket operator exemption. The installed Administrator rule excludes the protected System User from People, while System Operator may see it; [search](search.md) applies to authorized totals/results.

## Functional Requirements

### USER-FR-0004 — Register a User

**Actor:** An authorized manager.

**Preconditions:** A nonblank username, first and last name; valid emails if supplied; existing referenced Roles and Groups.

**Business rules (USER-FR-0004, USER-FR-0005, USER-FR-0006, USER-FR-0001, USER-FR-0002):** Reject the reserved username system. Trim names and username, normalize email addresses by trimming and lowercasing, remove duplicates and derive display name from the profile names. Validate all initial associations; failure leaves no User, partial assignment or successful creation audit. Registration does not provide sign-in credentials. Current registration assigns only the selected associations; omitted selections are empty.

**Expected outcome:** One ACTIVE User with stable identity and the requested valid initial assignments.

Automatic Global membership is an approved pending change tracked in [#453](https://github.com/taskmigo/taskmigo/issues/453); it is not yet part of the integrated registration behavior.

### GROUP-FR-0002 — Create and list Groups

- **GROUP-FR-0002, GROUP-FR-0001, GROUP-BR-0001:** An authorized manager creates a Group with stable identity, unique nonblank code, nonblank display name, optional description and optional child Groups and Roles. Parent-to-child relationships are directed and acyclic. Unknown references, duplicate code or invalid hierarchy prevent creation and partial assignments. Authorized lists expose the hierarchy.

### USER-FR-0007 — Replace direct Statements

- **USER-FR-0007, USER-FR-0003:** An authorized manager replaces an eligible User's complete direct Statement set with valid existing Statements. An empty replacement removes direct Statements only; Role and Group associations and inherited grants remain unchanged. Unknown references or an ineligible target prevent any change. No generic profile/status edit, Group edit/delete, User restore or new status-transition operation is promised.

## User Experience

### USER-UI-0001 — People

Team > People displays display name, username and state in a paginated list of 20 entries with result count and Previous/Next. Use aligned desktop columns, compact stacked rows, readable state labels and clear loading/empty/error/denied states with retry.

Authorized managers add a person from **Add person**: first name, last name and username are required, one email is optional, and Groups and Roles are chosen explicitly from searchable pickers whose selection survives searching and paging. The form states that registration creates no sign-in credentials. Server validation is authoritative: a failure keeps everything entered and shows the reason, and success returns to the list.

Rows have checkboxes and a select-page checkbox. Retained People and the signed-in person cannot be selected. With a selection, the count area shows the number selected, **Clear** and **Delete**, the only delete action. Selection covers the visible page and clears when the page changes. Confirmation lists the names and states that access is lost immediately, that there is no restore and that identifying data is erased after the retention period. Deletion is not atomic: each failure is reported by name while the rest continue, and failed people stay selected.

Filter, sort and columns follow the Tickets list. Filter is **Basic** (first name, last name and username contain; status equals; all combined) or **Expression**, and only the applied mode filters. Sort accepts several fields in priority order; the default is identity order, and display name and email are not sortable. Columns always show Name and optionally Username, Email, Status and Retained at, defaulting to Name, Username and Status, remembered per viewer. A search the server rejects leaves the applied search unchanged, and an empty result offers Clear filters. Removal of direct Statement management for Users is tracked in [#447](https://github.com/taskmigo/taskmigo/issues/447).

### GROUP-UI-0001 — Groups

Team > Groups lists names, codes and descriptions with the same pagination. The current view does not expand nested children. No visual hierarchy editor is implied by the approved business hierarchy. Creation and hierarchy visibility are tracked in [#448](https://github.com/taskmigo/taskmigo/issues/448); generic Group editing is not specified. Use the same list feedback and responsive behavior.

### USER-RETENTION-UI-0001 — Configuration

Settings presents application configuration including effective retention. Existing view is read-only: a User retention card shows the effective day duration (for example P30D). An authorized retention-edit screen is pending design in [#450](https://github.com/taskmigo/taskmigo/issues/450); it is not a current workspace action. No separate canonical screenshot exists for these routes.

Use [shared visual rules](../../DESIGN.md) and [workspace navigation](workspace.md).

## Acceptance Criteria

USER-AC-0002, USER-AC-0003, USER-AC-0004, USER-AC-0005, USER-AC-0006, USER-AC-0007: Verify normalization, reserved identity, atomic associations, hierarchy, immediate versus retained deletion, immutable retained state, expired/unexpired cleanup, concurrent operations, anonymized history, revoked access, authorized visibility and default/changed/invalid retention. Invalid associations and unauthorized deletion leave no partial records or disclosures.

### USER-RETENTION-AC-0001 — Delete with zero retention

**Given** an eligible User and a zero-day retention setting,

**When** an authorized manager deletes the User,

**Then** the User immediately becomes TOMBSTONE, loses access and identifying information, and retains stable historical identity without an intermediate retention timestamp.

### USER-AC-0001 — Reject invalid initial assignments

**Given** an authorized manager supplies valid User details but an unknown Role or Group,

**When** registration is submitted,

**Then** no User or partial initial assignments are created and no successful creation audit is recorded.

### USER-RETENTION-AC-0002 — Expire retention without resetting its start

**Given** a User was retained with a positive duration and the effective duration is shortened,

**When** the next cleanup evaluates that User at or after the new expiration threshold,

**Then** the User becomes TOMBSTONE once, identifying information is erased and stable historical identity remains.
