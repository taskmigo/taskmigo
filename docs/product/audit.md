---
type: Product Specification
title: "Audit history"
description: "Business audit attribution, history and privacy."
tags:
  - audit
  - privacy
---

# Audit history

## Overview

Entity Audit enables authorized oversight of business changes and protects identifying information during User deletion. It is distinct from authorization decisions.

## Actors and Permissions

Audited actions retain the responsible actor. Only a user authorized for audit history with unrestricted User visibility for that operation may browse it.

## Business Rules

- **AUD-FR-007:** Recording depends on audit capability being enabled. When enabled, missing responsible actor context or append failure prevents successful audited mutation. Do not represent disabled auditing as successful recording. Current audited User actions include creation, direct-Statement changes, retention/deletion and managed User provisioning; do not infer complete Ticket, Field or Type audit coverage from the generic recording model.

## Functional Requirements

### AUD-FR-001 — Record an auditable change

- **AUD-FR-001–003, AUD-DATA-001–002, AUD-CON-002–003:** When audit is enabled, relevant business change and event succeed or fail together. Preserve stable event identity, audited entity type/identity, actor identity, occurrence time and immutable ordered field changes. Event identity and historical relationships survive later privacy scrubbing (AUD-FR-002). Record the actual changed operation once (Create, Update or Delete), not inferred from differences; unchanged operations do not create events. The responsible actor is the initiating User or a named logical SYSTEM identity for independent system work, not automatically the application that performs the work. Logical SYSTEM actors are distinct from the protected System User account: they have stable identity but no login credentials or grants. Record executor and cause separately when available; retain the initiating actor across delegated work. No client can declare itself a trusted system actor. Sensitive changes show the affected field but never prior/new values, including in stored history. A sensitive change containing either value is invalid (AUD-FR-003).

### AUD-FR-004 — Anonymize historical identity

- **AUD-FR-004–005, AUD-DATA-003:** When a User becomes TOMBSTONE, retain event identities, relationships and dates. Replace the tombstoned User's actor username with Unknown user (do not anonymize unrelated logical SYSTEM actors); scrub username, first/last name and email changes. Record applicable lifecycle transitions and use sensitive markers for revoked grants, memberships, sessions and erased identifying fields. Never re-disclose purged values in deletion history.

### AUD-FR-006 — Browse User audit history

- **AUD-API-001–003, AUD-FR-006, AUD-QUAL-002, AUD-CON-004:** Supported collection is User history, newest occurrence first and event identity descending for ties, paginated. Caller needs audit permission and an unrestricted User object decision for the audit operation; a restricted decision denies the whole list rather than returning partial history. Permission is evaluated for this operation, not inferred from the People screen or a Role name. No independent authorization-decision log, generic entity history or custom audit filtering/sorting.

## User Experience

### AUD-UI-001 — User audit history

Settings offers authorized User audit history. Current list shows occurrence time, User identity and operation, with pagination and distinct loading/empty/failure states. Current columns are When, User (identity) and Action, 20 entries per page with result count and Previous/Next. The underlying event includes responsible actor and actor type, operation, executor/cause when available, and field changes. The current list does not display those details; a detailed viewer is tracked in [#451](https://github.com/taskmigo/taskmigo/issues/451). Any approved viewer must preserve the privacy rules above. Use neutral surfaces, aligned desktop columns and compact stacked rows, readable action labels, clear access-denied/error feedback and retry. Follow [shared visual rules](../../DESIGN.md) and [search pagination](search.md). No individual canonical screenshot exists; [Settings](../design/screens/settings/desktop-light.webp) shows entry navigation.

## Acceptance Criteria

AUD-VER-001–004: Verify correct responsible actor versus executor/cause, explicit operation, no event for unchanged audited operations, rejection of missing trusted attribution, atomic failure, sensitive values remain absent, tombstoning preserves event history but removes identifying values, unsupported entity types fail, restricted visibility denies the list, and newest-first order and pagination are correct.

### AUD-AC-001 — Reject incomplete audited changes

**Given** audit is enabled for a business mutation,

**When** recording its required event fails,

**Then** the mutation does not succeed and no partial business change remains.

### AUD-AC-002 — Preserve anonymized historical identity

**Given** a User appears in historical Audit events as actor or audited User,

**When** that User becomes TOMBSTONE,

**Then** event identities and timestamps remain, the former User's actor name is Unknown user, affected identifying changes contain no prior/new values and unrelated logical SYSTEM actors remain unchanged.

### AUD-AC-003 — Deny restricted history access

**Given** a caller has action permission for User audit but lacks unrestricted User visibility for that operation,

**When** the caller requests User audit history,

**Then** the entire request is denied without exposing partial history or totals.
