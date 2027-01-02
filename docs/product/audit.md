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

- **AUDIT-FR-0010:** Recording depends on audit capability being enabled. When enabled, missing responsible actor context or append failure prevents successful audited mutation. Do not represent disabled auditing as successful recording. Current audited User actions include creation, direct-Statement changes, retention/deletion and managed User provisioning; creation, changes and deletion of Groups ([GROUP-FR-0003](people.md#group-fr-0003--view-change-and-delete-a-group)) and Roles ([AUTHORIZATION-FR-0016](access.md#authorization-fr-0016--view-change-and-delete-a-role)), creation and deletion of Statements, and changes to what a User has in an Organization or a Project ([AUTHORIZATION-FR-0018](access.md#authorization-fr-0018--manage-access-in-an-access-scope)) are audited, as is every added, changed or removed membership, engagement and representation ([USER-FR-0010](people.md#user-fr-0010--record-memberships-and-engagements), [USER-FR-0013](people.md#user-fr-0013--record-representations)); Ticket creation and update are audited as described in AUDIT-FR-0011, discussions and changes to comments as described in AUDIT-FR-0014, changing the managing Organization of a User ([USER-FR-0014](people.md#user-fr-0014--set-the-managing-organization-of-an-account)), changes of Organizations as described in AUDIT-FR-0015, and email as described in AUDIT-FR-0016; do not infer Field or Type audit coverage from the generic recording model.

## Functional Requirements

### AUDIT-FR-0004 — Record an auditable change

- **AUDIT-FR-0004, AUDIT-FR-0005, AUDIT-FR-0006, AUDIT-BR-0004, AUDIT-BR-0005, AUDIT-BR-0001, AUDIT-BR-0002:** When audit is enabled, relevant business change and event succeed or fail together. Preserve stable event identity, audited entity type/identity, actor identity, occurrence time and immutable ordered field changes. Event identity and historical relationships survive later privacy scrubbing (AUDIT-FR-0005). Record the actual changed operation once (Create, Update or Delete), not inferred from differences; unchanged operations do not create events. The responsible actor is the initiating User or a named logical SYSTEM identity for independent system work, not automatically the application that performs the work. Logical SYSTEM actors are distinct from the protected System User account: they have stable identity but no login credentials or grants. Record executor and cause separately when available; retain the initiating actor across delegated work. No client can declare itself a trusted system actor. Sensitive changes show the affected field but never prior/new values, including in stored history. A sensitive change containing either value is invalid (AUDIT-FR-0006).

### AUDIT-FR-0011 — Record Ticket creation and updates

- **AUDIT-FR-0011:** When audit is enabled, each successful Ticket creation records exactly one Create event for the Ticket's stable identity with its original Type and Template version, initial title, status and every supplied custom value. Each successful, effective Ticket update records exactly one Update event containing only the changed title, status and custom values, each with before and after values; an omitted field is unchanged. A cleared or never-set optional value is absent and is distinct from empty text, zero and No. Custom values are identified by their stable Field key, which is never reused. Invalid, unauthorized, failed or unchanged requests record nothing. The event and the Ticket change commit or fail together (AUDIT-AC-0001), the actor is the initiating User, and values are masked as described in AUDIT-FR-0013. Existing Tickets are not backfilled, and Ticket deletion, attachments and Type, Field or Template changes are not audited here.

### AUDIT-FR-0014 — Record discussions and comments

- **AUDIT-FR-0014:** When audit is enabled, starting a [discussion](tickets.md#ticket-fr-0008--discuss-a-ticket-by-topic) and adding a comment each record exactly one Create event for the new discussion or comment, with its Ticket and the text as entered. Editing, deleting and restoring a comment each record one event with its actor; an edit records the revision numbers, not the text. The event commits or fails with the change, the actor of a Create event is the author, and values are masked as described in AUDIT-FR-0013. When a deleted comment is removed under [TICKET-FR-0015](tickets.md#ticket-fr-0015--keep-deleted-comments-only-for-the-retention-time), its text is removed from the earlier events too, and the events themselves stay. These events do not appear in the Ticket history.

### AUDIT-FR-0015 — Record Organization changes

- **AUDIT-FR-0015:** When audit is enabled, creating an [Organization](workspace.md#workspace-fr-0003--create-rename-and-move-organizations) records exactly one Create event with its key, name and parent. Renaming, moving, archiving and restoring each record exactly one Update event with the changed name, parent or status before and after. A refused or unchanged request records nothing. The event commits or fails with the change and the actor is the initiating User. An authorized manager browses the history of one Organization, newest first and paginated.

### AUDIT-FR-0016 — Record email

- **AUDIT-FR-0016:** When audit is enabled, requesting a [message](email.md) records one Create event with its template, category, originating scope, recipient User when there is one and the time by which it must be sent. Starting an attempt records an Update with the state, attempt number and configuration version. Each outcome records an Update with the state before and after, attempt number, reason and next attempt time. One delivery is one entity, so its events form the timeline of that message. Saving or removing the mail server records a Create, Update or Delete event with the changed fields; a changed password appears only as a sensitive change. The event commits or fails with the change. The actor is the requesting User, written as Unknown user once tombstoned, or a named SYSTEM identity; events of the background worker name it as executor and the mail job as cause. Email addresses, subjects, content, passwords and server replies are never recorded. Removing old delivery records does not remove these events.

### AUDIT-FR-0013 — Keep credentials and contact details out of history

- **AUDIT-FR-0013:** History never stores passwords, tokens, keys, email addresses or phone numbers. A field whose name declares such data, including a Ticket Field with such a key, is a sensitive change. Inside any other value, only the part that looks like a credential or an email address is replaced by a mask that names its type. If masking hides the whole difference, the change is sensitive. Titles, names and other values stay readable. The business record itself is not changed. Events recorded before this rule keep their values until User deletion scrubs them.

### AUDIT-FR-0012 — Browse Ticket audit history

- **AUDIT-FR-0012:** Only the System Operator and the specific Ticket's creator, and only while they can view that Ticket, may view its history; administrators and other users who can read or edit the Ticket cannot. The rule is enforced by the Statements that match the history route, evaluated on every direct request before pagination; a custom Statement whose target also matches that route is part of the decision; a denied or unknown Ticket returns the same not-found result and discloses no events, values, metadata or counts. History is newest first, paginated, and each event shows the operation, actor, time and field changes. The Ticket history API and its presentation on Ticket detail ([TICKET-UI-0005](ticket-screens.md#ticket-ui-0005--ticket-history)) are available. See [#569](https://github.com/taskmigo/taskmigo/issues/569).

### AUDIT-FR-0007 — Anonymize historical identity

- **AUDIT-FR-0007, AUDIT-FR-0008, AUDIT-BR-0006:** When a User becomes TOMBSTONE, retain event identities, relationships and dates. Replace the tombstoned User's actor username with Unknown user (do not anonymize unrelated logical SYSTEM actors); scrub username, first/last name and email changes. Record applicable lifecycle transitions and use sensitive markers for revoked grants, memberships, sessions and erased identifying fields. Never re-disclose purged values in deletion history.

### AUDIT-FR-0009 — Browse User audit history

- **AUDIT-FR-0001, AUDIT-FR-0002, AUDIT-FR-0003, AUDIT-FR-0009, AUDIT-BR-0007, AUDIT-BR-0003:** Supported collection is User history, newest occurrence first and event identity descending for ties, paginated. Caller needs audit permission and an unrestricted User object decision for the audit operation; a restricted decision denies the whole list rather than returning partial history. Permission is evaluated for this operation, not inferred from the People screen or a Role name. Access decisions are kept apart in the [ACL log](access.md#authorization-fr-0012--record-why-a-request-was-allowed-or-not). Apart from [Ticket history](#audit-fr-0012--browse-ticket-audit-history) and [Organization history](#audit-fr-0015--record-organization-changes), there is no other entity history. No custom audit filtering/sorting.

## User Experience

### AUDIT-UI-0001 — User audit history

Settings offers authorized User audit history. Current list shows occurrence time, User identity and operation, with pagination and distinct loading/empty/failure states. Current columns are When, User (identity) and Action, 20 entries per page with result count and Previous/Next. When is in the [time zone of the account](general.md#general-fr-0004--show-times-in-the-accounts-time-zone) with its offset. The underlying event includes responsible actor and actor type, operation, executor/cause when available, and field changes. The current list does not display those details; a detailed viewer is tracked in [#451](https://github.com/taskmigo/taskmigo/issues/451). Any approved viewer must preserve the privacy rules above. Use neutral surfaces, aligned desktop columns and compact stacked rows, readable action labels, clear access-denied/error feedback and retry. Follow [shared visual rules](../../DESIGN.md) and [search pagination](search.md). No individual canonical screenshot exists; [Settings](../design/screens/settings/desktop-light.webp) shows entry navigation.

## Acceptance Criteria

AUDIT-AC-0004, AUDIT-AC-0005, AUDIT-AC-0006, AUDIT-AC-0007: Verify correct responsible actor versus executor/cause, explicit operation, no event for unchanged audited operations, rejection of missing trusted attribution, atomic failure, sensitive values remain absent, tombstoning preserves event history but removes identifying values, unsupported entity types fail, restricted visibility denies the list, and newest-first order and pagination are correct.

### AUDIT-AC-0001 — Reject incomplete audited changes

**Given** audit is enabled for a business mutation,

**When** recording its required event fails,

**Then** the mutation does not succeed and no partial business change remains.

### AUDIT-AC-0002 — Preserve anonymized historical identity

**Given** a User appears in historical Audit events as actor or audited User,

**When** that User becomes TOMBSTONE,

**Then** event identities and timestamps remain, the former User's actor name is Unknown user, affected identifying changes contain no prior/new values and unrelated logical SYSTEM actors remain unchanged.

### AUDIT-AC-0003 — Deny restricted history access

**Given** a caller has action permission for User audit but lacks unrestricted User visibility for that operation,

**When** the caller requests User audit history,

**Then** the entire request is denied without exposing partial history or totals.
