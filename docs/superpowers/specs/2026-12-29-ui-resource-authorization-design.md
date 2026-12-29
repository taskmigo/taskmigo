---
type: Architecture
title: "UI resource authorization design"
description: "Approved design for controlling UI resources through ACL Statements."
tags:
  - architecture
  - authorization
---

# UI resource authorization through ACL Statements

Design for [#764](https://github.com/taskmigo/taskmigo/issues/764). Approved by the requester on 2026-12-29.

## Intent

An access administrator controls which pages, sections, fields and actions a User sees, by creating ACL Statements. A policy change needs no React change, rebuild or restart. UI visibility is never a permission to call the API or read data.

## Goals

- Stable UI resource identities, declared in TSX and collected into a versioned manifest at build time.
- ALLOW and DENY on those resources through existing Statement management and the existing engine: default deny, Deny wins, evaluation errors deny.
- One batched decision response for the signed-in User and the selected access scope.
- One set of React primitives, used by every protected surface.
- UI Statements alone decide what is shown: the legacy UI access checks are removed (asked by the requester).
- Managed default Statements that keep what eligible Users see today.

## Non-goals

- Replacing React, server-driven layouts, third-party Mini Apps or a second authorization engine.
- Replacing API path targets with operation IDs ([#728](https://github.com/taskmigo/taskmigo/issues/728)).
- Record-level UI conditions, such as "show Delete only on Tickets I created". Per-record buttons stay driven by the object authorization and permission flags that exist today.
- Protecting field values in the API: no redaction of responses, no refused writes and no restriction on filtering or sorting. This issue only hides fields in the UI; API protection is later work (decided by the requester). Existing Request and Object Statements still decide what is delivered.
- Sign-in, sign-out, Overview, the User's own account settings, language and the Organization switcher are not protected, so nobody can be locked out of them.

## Anti-goals

The feature fails if any of these happen, even if it works otherwise:

- A UI Allow lets a User do or read something that the API refused before.
- Renaming or removing a resource silently gives access that a Deny refused.
- A failed or missing decision shows protected UI.
- One User or Organization sees decisions cached for another.

## Constraints

- Statements and schema are pre-release: edit `V1__schema.sql` and the seeds in place; no data migration.
- Client and server ship as separate images and may run different versions during an upgrade.
- Access scopes follow [access scopes](../../architecture/access-scopes.md). The server resolves the scope from the request selection; it never accepts ownership facts from the client.

## Approaches

| Approach                                                    | Gains                                                                                    | Costs                                                                                                                         |
| ----------------------------------------------------------- | ---------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| **A. New Statement scope `ui` with a `ui.resource` target** | Same table, engine, precedence and management; UI identity stays apart from API identity | Schema, API, editors and delegation code change                                                                               |
| B. Encode resources as pseudo paths in `api.path`           | Almost no schema change                                                                  | Mixes UI and API identity, which the issue forbids; collides with #728; existing path reasoning would treat screens as routes |
| C. Separate UI permission table                             | Independent of Statements                                                                | A second permission system, which the issue excludes                                                                          |

**Picked: A** (chosen by the requester).

## Design

### Resource identity

- Format: two or more lower-case kebab-case segments joined by dots, at most 255 characters. Example: `tickets.detail.actions.edit`.
- Each resource has an ID, an English label and a context: `instance` or `organization`. `project` stays valid in the model but has no screens yet.
- An ID is never reused. Removing one adds it to a committed retirement list, which CI compares with the base revision, as for requirement IDs.
- A rename declares the old ID as `replaces` on the new resource. A Deny that targets the old ID also denies the new one. An Allow does not carry over, so access is lost until granted again, never gained.

### Each screen is decided on its own

The same piece of information on two screens is two resources. ACL Statements decide which screens show it; denying it on one screen says nothing about another.

### Custom Ticket Fields

Administrator-defined Fields do not exist at build time, so each screen that uses them declares a resource family whose members are composed at run time.

| Screen        | Member ID                             |
| ------------- | ------------------------------------- |
| Create form   | `tickets.create.custom-fields.<key>`  |
| Ticket detail | `tickets.detail.custom-fields.<key>`  |
| Edit form     | `tickets.edit.custom-fields.<key>`    |
| History       | `tickets.history.custom-fields.<key>` |
| Filter        | `tickets.filter.custom-fields.<key>`  |
| Sort          | `tickets.sort.custom-fields.<key>`    |

- `<key>` is the Field key. It keeps its case and underscores; it is the one segment that is not kebab-case.
- The server composes members from the Field registry of the selected Organization, archived Fields included, because old Tickets still show them. A new Field needs no build or deploy.
- To hide `salary` in the filter only, deny `tickets.filter.custom-fields.salary`. To hide it everywhere, deny `tickets.*.custom-fields.salary`.
- A member target needs a registered Field with that key in at least one scope where the Statement applies.
- A key is unique in its Organization and never freed, so a stored rule cannot later apply to another Field.
- A Field hidden on the edit form keeps its value, because an edit sends only changed values. A filter or sort that uses a Field hidden there is not applied, and the list says so.
- **A required Field without a value that is hidden on a form blocks it:** the form says why and cannot be submitted.
- A custom Role needs Allows for these resources, or it sees no custom Field.

### Coverage

Protected: every workspace page and its navigation entry (one shared ID), every control that changes data, every tab or card section that shows its own set of data, and the fields of person and Ticket detail views. Decoration, layout and the exclusions under Non-goals are not.

### Declaration and manifest

- A resource is declared with a literal ID, label and context, in TSX (`<UIResource …>`) or with a definition call where there is no element (navigation, routes, keyboard shortcuts, table columns). Repeating an identical declaration is allowed.
- A script parses the source (AST, not text search) and writes a sorted manifest. It fails on a non-literal value, an invalid ID, conflicting declarations, a reused retired ID, or a removed ID that is not retired.
- It also generates the TypeScript union of IDs and families, so a reference to an undeclared one fails typecheck.
- The manifest is committed under the web server's resources, like the OpenAPI snapshot. The client build regenerates it and fails on drift. Its version is a hash of its content.

### Statements

- `scope` gains `ui`. A Statement has exactly one of `target.api` or `target.ui`, and `target.ui` is required exactly when the scope is `ui`. The database enforces the same rule.
- `target.ui.resource` is an ID in which a whole segment may be `*`. A `*` in the middle stands for exactly one segment; a final `*` stands for one or more. So `tickets.*` covers everything under `tickets`, and `*` covers everything. No regular expressions. A new Statement must match at least one resource or family in the manifest.
- The condition has the form of a Request condition and sees `principal` and the Role functions. It has no `request`.
- Applicability, Role grants, inheritance and precedence are unchanged.
- A stored target that no longer matches any resource is kept, does nothing and is marked in the rule list.

### Delegation

Giving a UI Allow or removing a UI Deny is a change that gives access, so it needs delegation like any other. UI Statements never count as calling an API route. Every place that reads `target.api` today must handle a UI target.

### API

- `GET /api/v0/ui-access`, with the usual Organization selection: returns the manifest version and the IDs, family members included, allowed for the caller in that scope. It answers every signed-in User about themselves, like the other self-service routes. A selected Organization that the caller cannot open (the rule of the Organization switcher) is refused like an unknown one. Family members are returned only when the caller may list Tickets, Ticket Types or Ticket Fields there, so no one learns Field keys through this answer.
- `GET /api/v0/ui-resources`: lists the manifest and the family members of the selected Organization for editors. Ordinary Request authorization applies.
- Statement create, list and playground accept and return UI targets.

Anything not listed as allowed is denied. A newer client asking about a resource that an older server does not know, or the reverse, therefore gets it hidden, without blocking the rest of the application. On a version difference the client offers a reload.

### Client

- A provider loads decisions for the Instance and the selected Organization, cached per User and scope and dropped at sign-out.
- Decisions are read again on navigation, window focus, after any access or Field change and after any 403. There is no push channel, so an open, idle page updates at the next of these.
- Until decisions have been read for the User and scope, protected UI is not rendered; on failure it stays hidden and a retry is offered. A later re-read, also a failed one, keeps the last ones read for the same User and scope until a new answer arrives, so typed input is not lost.
- A denied element is absent from the DOM; its shortcut and other entry points do nothing. A direct URL to a denied page shows one shared "no access" view.
- UI Statements alone decide what is shown. The API still authorizes every call, so a page or section whose UI is allowed but whose API call is refused shows the shared "no access" view in its place.

### Removing the legacy UI access checks

Removed, with their tests:

- The page discovery that calls one API per destination to decide what to show (`WorkspaceAccess`, `workspace.canRead`, its protocol contract and Kernel module). Navigation, Settings, Overview, the Organization switcher and People with access use UI decisions instead.
- Sections that hide themselves because an API call answered 403, such as effective Statements on a person.

Kept, because they concern one record and UI resources cannot express that (see Non-goals): the check whether the User may set a given person's password, and the edit, delete and restore flags of a comment. Messages for a refused API call stay.

`AUTHORIZATION-UI-0006` in the product specification changes with this: UI Statements, not API access, decide which pages appear.

### Management

- Organization access rules: the add form gains the `ui` scope with a searchable resource picker.
- Instance rules are created through the Statement playground, so it gains the same scope: choose a resource and a User, see the decision and the deciding Statements, store the draft.
- UI decisions are not written to the ACL log one by one.

### Managed defaults

- System Operator gets UI Allow `*`.
- Administrator and the Organization and Project administrator Roles get UI Allow `*` with the same applicability as their API Allow, plus a UI Deny for each surface whose API they are denied: the ACL log, the Statement playground and, for Administrator, comment retention and effective Statements. A test checks that these Roles see no surface that the API refuses them.
- Basic User gets an Allow for each resource that a User with only that Role can use today. A test fixes that list before screens are migrated.
- **Custom Roles get nothing automatically .** A custom Role needs UI Allows for what is shown and API Allows for what works; the two are managed separately and can disagree.

A Deny on the management screens can lock administrators out of the UI, as an API Deny can today. The API stays available to fix it; no special protection is added.

## Delivery

One pull request with one commit for each step:

1. Statement scope, target, evaluation and delegation.
2. Declarations, manifest generator and server registry.
3. Decision and resource APIs.
4. React primitives, management screens and playground.
5. Migration of existing screens with managed defaults, and removal of the legacy checks.

Product requirements go to [access control](../../product/access.md), the technical decisions to `docs/architecture/ui-authorization.md`, with one changelog fragment.

Independent QC designs the test cases before code. Proof covers: two Users seeing different UI on one page, default deny, Deny precedence, Organization isolation, revocation, unknown resources, failed decisions, direct URLs, keyboard access, custom Fields including a newly registered and a required one, and hidden actions still refused by the API. Changed visual baselines need human approval, so the visual check may fail until then.

## Left to the builder

Parser library, component and hook names, manifest file layout, the exact ID of each surface and the code structure of the new evaluation path.
