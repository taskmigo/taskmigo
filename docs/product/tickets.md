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

All of the following belongs to one [Organization](workspace.md#workspace-br-0004--keep-the-work-of-each-organization-apart), and "unique", "shared" and "all" mean within that Organization. A registered Field defines stable identity, key, labels and value type. Labels have a mandatory English text and optional texts in the other supported languages. A Type owns its Template history. A Template version resolves Field membership, labels in every language and constraints independently of later registry changes. Each Ticket belongs to one Type and retains its original Template. A Ticket has any number of discussions, and each discussion has any number of comments.

## Lifecycle

A Field starts ACTIVE and may be archived permanently. A Type starts ACTIVE, can be retired and reactivated; its current Template remains active. A new Template becomes ACTIVE and supersedes the previous version permanently. The detailed transition conditions are defined in the following requirements.

## Functional Requirements

### TICKET-FIELD-FR-0004 — Register and manage Fields

- **TICKET-FIELD-FR-0004, TICKET-FIELD-BR-0003, TICKET-FIELD-BR-0001:** Each Field has a stable identity, unique case-sensitive key, default labels and immutable data type. Keys start with an ASCII letter, continue with letters, digits or underscores and have at most 200 characters. Labels follow [TICKET-FIELD-FR-0007](#ticket-field-fr-0007--label-fields-in-several-languages). Common Ticket attributes and reserved expression words cannot be registered as custom keys.
- **TICKET-FIELD-FR-0005, TICKET-FIELD-FR-0006:** A Field starts ACTIVE. Changing the default labels does not change existing Template labels. Archive is terminal and never frees a key for reuse. Existing active and superseded Templates, Tickets, values and query/policy references remain valid. New activation containing an archived Field fails. Concurrent duplicate registration permits at most one success; competing archive and activation must not commit a new Template containing a previously archived Field.
- **TICKET-FIELD-FR-0001, TICKET-FIELD-FR-0002, TICKET-FIELD-FR-0003:** Authorized managers register, list, inspect, rename and archive Fields. Lists include archived definitions ordered by key, with type, status and query capabilities. Unknown definitions, duplicate keys, invalid input and forbidden transitions fail without changes. No hard delete or reactivation. Archiving does not forbid changing the registry's default labels; they remain separate from immutable historical labels.

### TICKET-FIELD-FR-0007 — Label Fields in several languages

- **TICKET-FIELD-FR-0007:** Every Field label and ENUM option label has a mandatory English text and one optional text for each other language the product supports. Each text has 1 to 200 characters as defined in [GENERAL-FR-0001](general.md#general-fr-0001--support-unicode-text); a blank optional text is the same as none. Each text is normalized and checked as [GENERAL-FR-0006](general.md#general-fr-0006--normalize-and-check-names-that-people-read) says, and its length is counted after that. Unsupported languages are rejected. A reader sees the text in their own interface language, or the English text of the same definition when that translation is missing; the system never borrows a text from a newer Template or from the registry. Keys, saved values and queries never depend on language. Changing a registered Field's labels affects only the languages that were supplied: an omitted language keeps its text, an explicitly cleared one is removed, and English cannot be cleared.
- A Template version stores the complete resolved labels of its Fields and options in every language. A new version may replace them as a whole; otherwise it takes the Field's current labels. Published versions keep their labels when a translation is later added, changed or removed.

### TICKET-FIELD-FR-0008 — Keep ENUM options stable

- **TICKET-FIELD-FR-0008:** An ENUM option has a language-independent key and labels. The key identifies the option in Tickets, queries and policies and cannot change after publication; it has 1 to 200 characters and is unique within the Field's options. Labels may differ between Template versions. Removing an option from a new version keeps it in earlier versions and in the Tickets that use them.
- A key that any version of the Field has published stays reserved for that option across all Types. A new version that brings back a key which its starting version does not contain must state that it reuses the same option; otherwise it fails without changes. Asking to reuse a key that was never published also fails. Authorized managers can see which options a Field has already published.

### TICKET-FIELD-FR-0009 — Allow one or several ENUM selections

- **TICKET-FIELD-FR-0009:** Each Template version decides whether an ENUM Field accepts a single option or several. Single is the default. A Multiple value is a set of distinct declared options, always presented in the order of the version's options; repeated or undeclared options are rejected. A required Multiple Field needs at least one option. An empty selection is the same as no value. Changing the mode in a new version does not convert or revalidate existing Tickets.

#### Field constraints

**TICKET-FIELD-BR-0002:** The supported values and optional constraints are defined below and in TICKET-FR-0006. A Template may override the label and mark a Field required, but cannot redefine identity or type.

| Type     | Values                                | Optional constraints                          |
| -------- | ------------------------------------- | --------------------------------------------- |
| STRING   | Text                                  | Minimum and maximum length                    |
| NUMBER   | Number                                | Minimum and maximum value                     |
| BOOLEAN  | Yes or No                             | None                                          |
| DATE     | Calendar date                         | Minimum and maximum date                      |
| DATETIME | Date and time                         | Minimum and maximum instant                   |
| UUID     | Unique identifier                     | None                                          |
| ENUM     | One or several of the allowed options | Allowed options; single or multiple selection |

Reserved keys: id, ticketTypeId, templateVersionId, schemaInstanceId, title, status, createdBy, createdAt, updatedAt, version, customFields, const, if, else, return, in, true, false, null, all, any, none, len, contains.

Reject unsupported constraints, unknown fields, wrong types and absent required values without modifying a Ticket. All range endpoints are inclusive; text length bounds must be nonnegative whole numbers; text length counts characters as defined in [GENERAL-FR-0001](general.md#general-fr-0001--support-unicode-text); a lower bound cannot exceed its upper bound. Declared enum options follow [TICKET-FIELD-FR-0008](#ticket-field-fr-0008--keep-enum-options-stable). A Template can contain an ENUM without options; a supplied value cannot pass validation for that snapshot. A later version with options makes valid values available to new Tickets but does not change older snapshots. A required text value is present when supplied as text; nonblank or minimum-length validation is a separate rule. Optional values may be cleared; zero and No are real values, not absent. Do not silently convert incompatible types. See [Ticket screens](ticket-screens.md#ticket-ui-0002--create-ticket) for stricter form-level validation and its current limitations.

### TICKET-TYPE-FR-0003 — Create and manage Ticket Types

- **TICKET-TYPE-FR-0003, TICKET-TYPE-FR-0004, TICKET-TYPE-BR-0001, TICKET-TYPE-BR-0002, TICKET-TYPE-FR-0001:** A new Type has a unique immutable key, stable identity, nonblank name, ACTIVE status and initial active Template, possibly empty. Creation succeeds as a whole or not at all. Name, status, color and icon may change; key and identity cannot. A RETIRED Type cannot accept new Tickets; existing Tickets remain intact and authorized edits remain possible. An authorized manager can return a retired Type to ACTIVE without creating a new Template. Type lists are ordered by key and include retired Types.

### TICKET-TEMPLATE-FR-0004 — Activate and inspect Template versions

- **TICKET-TEMPLATE-FR-0004, TICKET-TEMPLATE-FR-0005, TICKET-TEMPLATE-FR-0006, TICKET-TEMPLATE-BR-0001, TICKET-TEMPLATE-BR-0003, TICKET-TEMPLATE-FR-0001, TICKET-TEMPLATE-FR-0002, TICKET-TEMPLATE-FR-0003:** Configure the complete field set using existing ACTIVE Fields once each. The labels default to the Field's current labels; required defaults to false. Activation creates the next positive version and supersedes the previous active version as one action. Exactly one version remains ACTIVE even for a retired Type; previous versions are SUPERSEDED. Each version's membership, resolved labels and rules are immutable. History is readable in ascending version order, including activation and supersession dates. No separate persistent draft, publish, retire or delete action exists for Templates. An authorized manager can activate a version even while its Type is retired; this does not make the Type eligible for new Tickets. There is no business-defined field ordering or default-value rule. The server permits activating an unchanged valid field set. The workspace activation editor requires an explicit change to the complete field set and confirmation. See Ticket screens.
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

### TICKET-FR-0008 — Discuss a Ticket by topic

- **TICKET-FR-0008:** A discussion holds one topic about one Ticket. It has a title of 1 to 200 characters in plain text and a description of 1 to 10,000 characters in Markdown. Both reject blank text and count characters as defined in [GENERAL-FR-0001](general.md#general-fr-0001--support-unicode-text). A discussion keeps its author, its creation time, the time of its latest activity and its number of comments. The discussions of a Ticket are listed by the time they were started, in the [order the reader chose](#ticket-fr-0012--order-discussions-and-comments), and in pages. An invalid or refused attempt creates nothing.

### TICKET-FR-0009 — Comment in a discussion

- **TICKET-FR-0009:** A comment belongs to one discussion and has 1 to 10,000 characters of Markdown, with the same rules for blank text and counting. It keeps its author and creation time and becomes the latest activity of its discussion. Comments are listed by the time they were written, in the [order the reader chose](#ticket-fr-0012--order-discussions-and-comments), and in pages. Comments sent at the same time are all kept, counted and ordered. Starting a discussion or commenting does not change the Ticket, its update time or its history.

### TICKET-FR-0010 — Limit discussions to people who can view the Ticket

- **TICKET-FR-0010:** Only a user who may view the Ticket under the current [access rules](access.md) can read its discussions and comments or add to them; a discussion never reveals a Ticket the user may not view. Reading, starting a discussion and commenting are separate actions that Statements allow or deny, and none of them requires permission to edit the Ticket. An unknown discussion and one that belongs to another Ticket return the same not-found result.

### TICKET-FR-0011 — Attribute discussions and comments

- **TICKET-FR-0011:** The author is the signed-in user who sends the text; a client cannot name another one. Readers see the author's current name, or that the author is unknown once the account has been erased, and the text stays. Starting a discussion and adding, editing, deleting and restoring a comment are [audited](audit.md#audit-fr-0014--record-discussions-and-comments).

### TICKET-FR-0012 — Order discussions and comments

- **TICKET-FR-0012:** Each user saves two orders on the account, one for comments and one for discussions; each is newest first until chosen otherwise. Both follow the time of creation, never the time of an edit, deletion or restore, and items created at the same time keep one stable order, so that pages neither repeat nor skip an item. A reader may choose another order for the list or the discussion being viewed. That choice is temporary: it is not saved and ends when the reader leaves or reloads the view. The description of a discussion always comes before its comments.

### TICKET-FR-0013 — Edit a comment

- **TICKET-FR-0013:** The author of a comment, and a user whom a Statement allows to change that comment, may change its text under the rules of [TICKET-FR-0009](#ticket-fr-0009--comment-in-a-discussion). The comment keeps its identity, author, creation time and place. Every change keeps the earlier text as a revision with its editor and time; the first revision is the original text. A submission with the same text changes nothing. A submission that started from an outdated text fails without overwriting the newer one. Everyone who can read the comment can read its revisions. A deleted comment cannot be edited.

### TICKET-FR-0014 — Delete and restore a comment

- **TICKET-FR-0014:** The author of a comment, and a user whom a Statement allows to delete that comment, may delete it. A deleted comment keeps its place and count and shows only who deleted it, when, and until when it can be restored; its text and revisions are not shown to anyone. The author, and a user allowed to restore that comment, may restore it before the deadline, with the same identity, text and revisions. A comment can be deleted and restored any number of times, and each deletion and restore is recorded. Editing, deleting and restoring a comment do not change the Ticket or the latest activity of the discussion.
- Having the System Operator Role alone does not allow changing, deleting or restoring the comment of another user.

### TICKET-FR-0015 — Keep deleted comments only for the retention time

- **TICKET-FR-0015:** An installation-wide setting holds the number of days a deleted comment can be restored: a whole number from 1 to 3650, 7 until changed. A day is 24 hours. System Operators view and change it in [Settings](workspace.md#workspace-ui-0005--settings), and each change is recorded with its old and new value, actor and time. An upgrade never replaces a chosen value. Each deletion fixes its own deadline from the setting at that moment; later changes apply only to later deletions.
- From the deadline on, the comment cannot be restored. A scheduled task then permanently removes its text, its revisions and every other kept copy of the text, including the one in the audit history. It keeps the comment's identity, discussion, author, creation time, deletion and removal time. A restore and the removal of the same comment never both succeed.

### Finding Tickets

**TICKET-QUERY-FR-0002, TICKET-QUERY-FR-0003, TICKET-QUERY-FR-0004, TICKET-QUERY-FR-0005, TICKET-QUERY-FR-0001, TICKET-QUERY-BR-0001, TICKET-QUERY-BR-0002:** Type scope, valid filters and permissions determine visible results and counts before paging. Unauthorized or missing targets are not returned or modified. The shared registry defines one stable Field namespace across Types and versions, including archived Fields. Type scope restricts Tickets, not registered Field availability. A Ticket lacking a field or value has an absent value, not zero or empty text; nonempty comparisons, including inequality, do not match absence. Explicit absence comparisons follow [search rules](search.md). A stored empty string is text, not absence.

| Field category          | Comparisons              | Sort |
| ----------------------- | ------------------------ | ---- |
| Text                    | Equal, unequal, contains | Yes  |
| Number, date, date/time | Equal, unequal, ordered  | Yes  |
| Boolean, identifier     | Equal, unequal           | No   |
| Enum                    | Equal, unequal, contains | No   |

**TICKET-QUERY-FR-0006:** Versions of one ENUM Field may differ between Single and Multiple selection, and one query covers both. Contains matches a Ticket whose value includes exactly the given option key, in either mode; it never matches part of a key. Equal and unequal compare Single values only, so a Ticket with a Multiple value matches neither. Comparing with an absent value works in both modes. The same meaning applies to [access rules](access.md): a rule that must cover Multiple values has to use contains, because an equality rule, including a deny rule, does not apply to them. Queries use option keys, never labels.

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

### TICKET-FIELD-AC-0002 — Fall back to the English label

**Given** a Template version has an English and a Vietnamese label for a Field,

**When** a reader using Japanese opens a Ticket of that version,

**Then** the label appears in that version's English text, and adding a Japanese label to the registry later does not change it.

### TICKET-FIELD-AC-0003 — Reuse a published option key

**Given** an earlier version published an ENUM option that the current version no longer contains,

**When** a manager activates a version that declares the same key without stating that it is the same option,

**Then** the activation fails without a new version; stating the reuse succeeds, and earlier Tickets keep their value and label.

### TICKET-QUERY-AC-0003 — Find Tickets across selection modes

**Given** one Ticket holds an option of an ENUM Field as its Single value and another holds the same option among several,

**When** a user filters for values that contain that option,

**Then** both Tickets are found, while filtering for equality finds only the Single one.

### TICKET-AC-0008 — Continue an older discussion

**Given** a Ticket has two discussions,

**When** a user who can view the Ticket comments in the older one,

**Then** that discussion shows one more comment and keeps its place in the list, the comment appears in the place its creation time gives it, and the Ticket's values, update time and history stay the same.

### TICKET-AC-0009 — Hide the discussions of a hidden Ticket

**Given** a Ticket has a discussion and a user may comment but may not view this Ticket,

**When** the user requests the discussions or sends a comment,

**Then** the request is refused without revealing a title, text or count, and no comment is added.

### TICKET-AC-0010 — Restore a deleted comment

**Given** a comment that was edited once has been deleted,

**When** its author restores it before the deadline,

**Then** it is back in the same place with its latest text and both revisions.

### TICKET-AC-0011 — Remove a comment after the retention time

**Given** a comment was deleted while the retention setting was 7 days,

**When** the setting is then raised to 30 days and 7 days pass,

**Then** the comment can no longer be restored, its text and revisions are removed, and its tombstone stays.

## Scope boundaries

Replies to a comment, mentions, editing or deleting a discussion, and resolving, reopening or locking a discussion are planned in [#570](https://github.com/taskmigo/taskmigo/issues/570) and not available yet. So is recognizing a text that is sent again after its answer was lost; until then it is added twice. The ACL log does not yet explain a discussion request that is refused because of the access to its Ticket. Project association, workflow transitions, assignment, attachments, relationships, bulk changes and Ticket deletion are not yet specified. The [approved shared registry and atomic activation decision](https://github.com/taskmigo/taskmigo/issues/342) supersedes the old draft/publish/retire model. No implicit legacy-data conversion. See [Ticket screens](ticket-screens.md) and [workspace setup](workspace.md).
