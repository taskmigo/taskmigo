---
type: Product Specification
title: "Access control"
description: "Effective permissions, role hierarchy and access management."
tags:
  - authorization
  - permissions
---

# Access control

## Overview

Authorized managers configure Statements and Roles. A Statement is a stable uniquely coded rule with optional description, Allow or Deny effect, action target and nonblank condition. Roles group grants and may inherit child Roles; Groups contribute effective subjects. Access depends on effective rules, not the name of a Role.

## Actors and Permissions

Authorized managers create and manage Statements and Roles and replace a Role's direct Statements. Every actor is subject to effective permission decisions; no Role name bypasses a deny.

## Business Model

A Statement describes a unique code, effect, scope, action target and condition. A Role has stable identity, unique code, display name, optional description, direct Statements and optional child Roles. A User receives access through Roles and Groups, and existing direct grants remain effective; the effective grant set includes reachable assignments without counting duplicates as additional privileges.

## Business Rules

### Effective permissions

- **AUTHORIZATION-BR-0023, AUTHORIZATION-BR-0024, AUTHORIZATION-BR-0025, AUTHORIZATION-BR-0026, AUTHORIZATION-BR-0027, AUTHORIZATION-BR-0028, AUTHORIZATION-BR-0029, AUTHORIZATION-FR-0007, AUTHORIZATION-FR-0008, AUTHORIZATION-BR-0021, AUTHORIZATION-BR-0022, AUTHORIZATION-BR-0012:** Direct and inherited Role/Group grants contribute to effective Statements. Role child links refer to existing Roles and cannot form cycles. Managed rules retain stable identity by code; runtime creation requires unique code. Rules target an action in Request scope (whether the action is permitted) or Object scope (which resources are permitted). A stored invalid policy must never grant access. Action targeting matches the complete action path without query parameters and the exact method or the explicit all-methods wildcard; a malformed or unsupported target grants nothing (AUTHORIZATION-BR-0012).
- **AUTHORIZATION-BR-0014, AUTHORIZATION-BR-0015, AUTHORIZATION-BR-0016, AUTHORIZATION-BR-0018, AUTHORIZATION-BR-0019, AUTHORIZATION-BR-0020, AUTHORIZATION-BR-0017, AUTHORIZATION-BR-0011, AUTHORIZATION-BR-0013:** Deny by default. At least one matching effective Allow must be true; any matching Deny overrides all Allows. Invalid conditions, missing identity information and evaluation failure deny rather than grant. Use current effective rules on each new operation, consistently for its action and resource checks. An action allowance does not grant access to every resource.
- **AUTHORIZATION-BR-0004, AUTHORIZATION-BR-0005, AUTHORIZATION-BR-0006, AUTHORIZATION-BR-0007, AUTHORIZATION-BR-0008, AUTHORIZATION-FR-0006:** A resource is visible/mutable only if at least one matching Object Allow permits it and no matching Deny excludes it. Unknown attributes, unsupported operators and invalid comparisons fail closed. Filters, sorting and pagination cannot bypass visibility. Unauthorized records do not contribute to totals or targeted mutations. Neither Administrator nor System Operator has implicit unguarded access.
- **AUTHORIZATION-BR-0009, AUTHORIZATION-BR-0010, AUTHORIZATION-BR-0001, AUTHORIZATION-BR-0002, AUTHORIZATION-BR-0003:** Request rules may consider permitted user identity, action context, the lists that the request sends and the effective Roles of Users, Groups and Roles; Object rules may consider user identity, action context and supported resource attributes. A rule that needs a list or Roles which cannot be read refuses the request. Do not expose credentials, secrets or private system state as rule inputs. Conditions must use allowed features and produce valid decisions. Expression syntax belongs to the engineering integration contract.
- **AUTHORIZATION-BR-0030:** Creating a Statement succeeds only if its target and condition can be evaluated for every action it covers. Otherwise reject it, explain what is wrong and where in the condition when known, and store nothing. A Statement that became invalid after it was stored still grants nothing, and operators can identify it from the denial. See [#630](https://github.com/taskmigo/taskmigo/issues/630).

### Installed access defaults

The default managed roles are Basic User, System Operator and Administrator. These are ordinary policy-controlled Roles, not bypass identities. The Global Group has Basic User; the protected System User has System Operator and belongs to Global; admin has Administrator and belongs to Global. Basic User lets a Ticket's creator request that Ticket's history ([AUDIT-FR-0012](audit.md#audit-fr-0012--browse-ticket-audit-history)). Basic User and Administrator also have the Denies that keep the System Operator Role to System Operators ([AUTHORIZATION-FR-0017](#authorization-fr-0017--give-the-system-operator-role)). Basic User has no other Statements; the Administrator role has a Deny so that it sees history only for Tickets it created. Its description is not evidence of any other allowed operation. See [User registration](people.md#user-fr-0004--register-a-user) for current initial membership and the pending default-Global change.

System Operator and Administrator have broad action grants and read visibility through their configured rules, subject to explicit denies, target-specific mutation rules and business invariants. The installed Administrator rule excludes System User from the People collection; System Operator can see that account. Both roles also hide the signed-in User from the People collection. Only System Operator may read another person's effective Statements ([USER-UI-0004](people.md#user-ui-0004--effective-statements)), use the Statement playground ([AUTHORIZATION-UI-0003](#authorization-ui-0003--statement-playground)) or read the ACL log ([AUTHORIZATION-UI-0004](#authorization-ui-0004--acl-log)), which reveal the Statements of any User; the installed Administrator rules deny all three. Both may update Tickets and change or delete Groups and Roles that are not installed under the installed rules, but neither may delete the protected System User or repeat retained-user deletion. Other object mutations require their applicable allow rules; do not infer blanket permission from a role name.

The installed Administrator and System Operator receive explicit password-setting Request and Object grants and permission-check Request access. Other grants may authorize specific targets, including Administrators; the same target policy governs both action visibility and mutation. Basic User receives no credential-setting grant. A Deny overrides an Allow, and self, protected System User and inactive targets remain ineligible regardless of grants. See [People](people.md).

Every migration sets these installed Roles and the Global Group back to their definition. They are therefore marked **Built-in** and are neither editable nor deletable ([AUTHORIZATION-FR-0016](#authorization-fr-0016--view-change-and-delete-a-role), [GROUP-FR-0003](people.md#group-fr-0003--view-change-and-delete-a-group)); access that differs from them belongs in a Role of its own.

Changing, deleting and restoring a [comment](tickets.md#ticket-fr-0013--edit-a-comment) are separate actions. The author may use them on their own comment when the request is allowed; anyone else also needs an object Allow for that comment. No installed Role has such an Allow, and Administrator has a Deny on the [comment retention setting](tickets.md#ticket-fr-0015--keep-deleted-comments-only-for-the-retention-time).

### ACL permission matrix

This is a reference for business actions and installed access defaults, not a Role editor or a grant of additional permissions. The owning requirements remain authoritative for validation and workspace availability. See the [API authorization matrix](../engineering/server/authorization-matrix.md) for exact targets, conditions and enforcement boundaries.

Read each operation row for an active signed-in User with only the named installed Role, without other direct or inherited Statements. Actual Users can have multiple Roles; evaluate their combined effective Statements as described below. A logical SYSTEM audit actor is not a permission-bearing User. Public Home and sign-in are not ACL grants; see [Workspace](workspace.md).

- **R**: Request permission is required; no separate Object check currently applies.
- **R + O**: Request permission and the applicable Object decision are required.
- **S**: Own-language self-service for an active signed-in user principal; linked service principals still require Request permission.
- **Allow**: The installed grants satisfy the applicable ACL scopes, subject to business invariants and valid targets.
- **Conditional**: An applicable restriction or related action permission must also be satisfied.
- **Not granted**: The Role provides no applicable Allow. This is not an explicit Deny.
- **Self-service**: Access is provided by the observed self-service exception, not by the Role.

#### People

[People and retention](people.md).

| Action        | Scope | Basic User  | System Operator | Administrator | Description                                                                                                                                                               |
| ------------- | ----- | ----------- | --------------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| List / search | R + O | Not granted | Conditional     | Conditional   | Find permitted Users and authorized totals. Both roles exclude the current User; Administrator also excludes System User. Tombstones are excluded by the lifecycle rules. |
| Register      | R     | Not granted | Allow           | Allow         | Register a User with valid identity and selected existing Roles and Groups; does not issue initial credentials.                                                           |
| Delete        | R + O | Not granted | Conditional     | Conditional   | Remove access and apply retention to a permitted User; both roles exclude self, System User and retained Users. Tombstones are not deletable.                             |

#### Groups, Roles and Statements

[People and Groups](people.md) and AUTHORIZATION-FR-0009.

| Action                            | Scope | Basic User  | System Operator | Administrator | Description                                                                                                                                  |
| --------------------------------- | ----- | ----------- | --------------- | ------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Groups — list / search            | R + O | Not granted | Allow           | Allow         | Find permitted Groups, hierarchy and authorized totals.                                                                                      |
| Groups — create                   | R     | Not granted | Allow           | Allow         | Create a Group with unique code, existing referenced Roles and child Groups, and an acyclic hierarchy.                                       |
| Roles — list / search             | R + O | Not granted | Allow           | Allow         | Find permitted Roles and their hierarchy.                                                                                                    |
| Roles — create                    | R     | Not granted | Allow           | Allow         | Create a unique Role with valid child Roles and no cycles.                                                                                   |
| Roles — replace direct Statements | R     | Not granted | Allow           | Allow         | Replace only the Role's direct Statement assignments; empty input clears them without changing inherited access.                             |
| Statements — list / search        | R + O | Not granted | Allow           | Allow         | Find permitted Statements and authorized totals.                                                                                             |
| Statements — create               | R     | Not granted | Allow           | Allow         | Store a uniquely coded rule with effect, scope, target and condition; structurally valid but invalid executable policies never grant access. |
| Statements — delete               | R     | Not granted | Allow           | Allow         | Remove an existing Statement and its assignments, not its Roles or Users.                                                                    |

#### Tickets

[Tickets](tickets.md), TICKET-FR-0004 and TICKET-FR-0006.

| Action        | Scope | Basic User  | System Operator | Administrator | Description                                                                                                               |
| ------------- | ----- | ----------- | --------------- | ------------- | ------------------------------------------------------------------------------------------------------------------------- |
| List / search | R + O | Not granted | Allow           | Allow         | Find permitted Tickets and counts within selected Type scope and filters before pagination.                               |
| Read          | R + O | Not granted | Allow           | Allow         | Read an existing permitted Ticket and its original Template definitions.                                                  |
| Create        | R     | Not granted | Allow           | Allow         | Create a Ticket using an active Type and current Template; reject invalid values or a stale expected Template.            |
| Update        | R + O | Not granted | Allow           | Allow         | Change permitted Ticket Title, Status or custom values against its original Template; unchanged values produce no change. |

#### Ticket management

[Tickets and dynamic fields](tickets.md).

| Action                        | Scope | Basic User  | System Operator | Administrator | Description                                                                                                        |
| ----------------------------- | ----- | ----------- | --------------- | ------------- | ------------------------------------------------------------------------------------------------------------------ |
| Fields — list / inspect       | R     | Not granted | Allow           | Allow         | Read registered Field definitions, including archived ones.                                                        |
| Fields — register             | R     | Not granted | Allow           | Allow         | Register a reusable Field with a unique key and valid definition.                                                  |
| Fields — rename / archive     | R     | Not granted | Allow           | Allow         | Change label or archive a Field without hard deletion or reactivation.                                             |
| Types — list / inspect        | R     | Not granted | Allow           | Allow         | Read Ticket Types, including retired Types.                                                                        |
| Types — create                | R     | Not granted | Allow           | Allow         | Create a unique Type and initial Template atomically.                                                              |
| Types — update                | R     | Not granted | Allow           | Allow         | Change Type name, appearance or lifecycle while retaining key and identity.                                        |
| Templates — history / inspect | R     | Not granted | Allow           | Allow         | Read the immutable versions belonging to a Type.                                                                   |
| Templates — activate version  | R     | Not granted | Allow           | Allow         | Activate a complete valid field set as a new version; exactly one active version remains, even for a retired Type. |

#### Configuration, audit, account and search

[People](people.md), [Audit](audit.md), [General](general.md) and [Search](search.md).

| Action                             | Scope | Basic User   | System Operator | Administrator | Description                                                                                                                                                 |
| ---------------------------------- | ----- | ------------ | --------------- | ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Configuration — read               | R     | Not granted  | Allow           | Allow         | Read effective User retention configuration.                                                                                                                |
| Configuration — update             | R     | Not granted  | Allow           | Allow         | Change retention to a whole nonnegative number of days; invalid changes do not save.                                                                        |
| Audit — browse User history        | R + O | Not granted  | Conditional     | Conditional   | Browse User history only with unrestricted User Object visibility for the audit action; no partial history.                                                 |
| Account — own language             | S     | Self-service | Self-service    | Self-service  | Read or change the signed-in active User's own display language; no Statement is required for a user principal.                                             |
| Search — discover fields / analyze | R     | Not granted  | Conditional     | Conditional   | Discover supported search attributes or analyze a filter only with Request permission for the requested list action as well; no resource rows are returned. |

#### Default Role Statement matrix

The entries below explain each installed Statement's contribution, not a User's final access. Assigned means the Role directly contributes that Statement; a dash means it does not. Basic User has no Statements. The Global Group contributes Basic User; assigning multiple Roles or reaching the same Statement via more than one Group does not multiply privileges. The exact stable codes, targets and predicates are in the [installed Statement reference](../engineering/server/authorization-matrix.md#installed-statements).

| Statement code                   | Scope / effect  | Description                                                                                                                       | Basic User | System Operator | Administrator |
| -------------------------------- | --------------- | --------------------------------------------------------------------------------------------------------------------------------- | ---------- | --------------- | ------------- |
| `system_operator_request_all`    | Request / Allow | All versioned actions, regardless of method; condition always true. Does not imply Object access.                                 | —          | Assigned        | —             |
| `system_operator_object_all`     | Object / Allow  | All objects of versioned read actions where Object authorization applies; condition always true. Does not grant mutation targets. | —          | Assigned        | —             |
| `administrator_request_all`      | Request / Allow | Same broad action permission as System Operator; condition always true.                                                           | —          | —               | Assigned      |
| `administrator_object_all`       | Object / Allow  | Same broad read-object permission as System Operator, subject to effective denies.                                                | —          | —               | Assigned      |
| `administrator_hide_system_user` | Object / Deny   | Exclude the object whose username is system from the exact People collection action, any method; not other User actions or audit. | —          | —               | Assigned      |
| `user_list_hide_self`            | Object / Deny   | For People list, exclude an object whose identity equals the acting User's identity.                                              | —          | Assigned        | Assigned      |
| `user_delete_object_allow`       | Object / Allow  | Allow any candidate User targeted by the deletion action; condition always true, subject to denies and lifecycle.                 | —          | Assigned        | Assigned      |
| `user_delete_deny_retained`      | Object / Deny   | Exclude deletion targets with RETAINED status; does not itself exclude tombstones or other statuses.                              | —          | Assigned        | Assigned      |
| `user_delete_deny_system`        | Object / Deny   | Exclude deletion targets whose username is system.                                                                                | —          | Assigned        | Assigned      |
| `user_delete_deny_self`          | Object / Deny   | Exclude deletion targets whose identity equals the acting User's identity.                                                        | —          | Assigned        | Assigned      |
| `ticket_update_object_allow`     | Object / Allow  | Allow any Ticket targeted by update; condition always true, subject to denies and original Template validation.                   | —          | Assigned        | Assigned      |

These defaults are not universal business restrictions. System User protection and retention lifecycle rules apply independently of the deletion Statements. The installed self-deletion restriction is a policy decision, not a demonstrated invariant for every custom policy. The broad read grants cover audit, but the People-list-specific denies do not. A restrictive Object decision for audit itself denies the entire request.

#### Effective permission decision matrix

Collect direct Statements and Roles from the User, assigned Groups and their reachable child Groups. Include Statements from each assigned Role and its reachable child Roles. Take the union of distinct Statements; do not choose a highest Role or evaluate Roles in isolation. Role and Group cycles are forbidden. Evaluate only the Statements matching the action and scope, using the current effective grant set for each new operation. This is the existing behavior in AUTHORIZATION-AC-0001, AUTHORIZATION-AC-0002 and AUTHORIZATION-AC-0003.

| Matching Allow                     | Matching Deny          | Result | Description                                                         |
| ---------------------------------- | ---------------------- | ------ | ------------------------------------------------------------------- |
| No matching Allow                  | No matching Deny       | Deny   | No grant, even if one or more Roles are assigned.                   |
| At least one true Allow            | No true Deny           | Allow  | Grants combine across Roles, Groups and direct Statements.          |
| At least one true Allow            | At least one true Deny | Deny   | The source, ordering and number of grants do not change precedence. |
| No true Allow                      | At least one true Deny | Deny   | A Deny cannot grant access.                                         |
| Applicable policy evaluation fails | Any                    | Deny   | Failure is not a grant.                                             |

For Object scope the same decision applies to each candidate resource; the permitted set is the union of matching Allows excluding the union of matching Denies. Filtering, sorting, pagination and counts cannot restore excluded records.

| Request decision | Object decision            | Authorization result | Description                                                                                                    |
| ---------------- | -------------------------- | -------------------- | -------------------------------------------------------------------------------------------------------------- |
| Allow            | Not applicable             | Allow                | Request-only operation.                                                                                        |
| Allow            | Permits target             | Allow                | Subject to business validation.                                                                                |
| Allow            | Excludes target / no Allow | Deny target          | A collection omits excluded objects from items and totals; a targeted operation cannot use an excluded object. |
| Deny             | Any                        | Deny action          | Object access cannot rescue a denied Request.                                                                  |

Self-service is outside this Statement decision table. A role name never bypasses Statement evaluation. Authorization success does not guarantee successful business validation.

#### Combined Role examples

The first five examples use the installed defaults only; the last two illustrate configurable policies, not additional managed Roles or grants.

| Effective Role set                                                    | Action / target             | Result                                 | Why                                                                                             |
| --------------------------------------------------------------------- | --------------------------- | -------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Basic User + System Operator                                          | List another ordinary User  | Visible                                | Basic User contributes nothing; System Operator contributes read allowance.                     |
| Administrator + System Operator                                       | List System User (not self) | Excluded                               | Administrator's exact People deny overrides both read Allows.                                   |
| Administrator + System Operator                                       | List own account            | Excluded                               | The shared self-hide Statement applies once, regardless of duplicate assignments.               |
| Administrator + System Operator                                       | Delete retained User        | Denied                                 | The shared retained-target Deny overrides the deletion-target Allow.                            |
| Administrator + System Operator                                       | Browse User audit           | Allowed by default                     | Both GET Object Allows cover the audit action; the People collection denies do not match it.    |
| Custom Role A + custom Role B (illustrative)                          | Update a Ticket             | Allowed if both required scopes permit | A provides Request Allow; B provides Object Allow for that Ticket. Neither alone is sufficient. |
| Previous custom Roles + inherited matching Object Deny (illustrative) | Update the same Ticket      | Denied                                 | Inherited Deny overrides Object Allow; another Request grant does not change that.              |

### Scope boundaries and open decisions

The scope column describes the currently applied authorization checks; it does not approve expanding or weakening them. Request-only management operations do not offer per-record ACL restrictions today. Whether to require Object permission for targeted management operations (for example Statement deletion, replacement of a Role's direct Statements, Ticket Field or Type updates and Template activation) requires an explicit product decision. The [matrix review issue](https://github.com/taskmigo/taskmigo/issues/572) records the implementation comparison and decision questions.

No generic User edit, Group edit/delete, Role detail/edit/delete, Statement edit, Ticket delete, Field hard delete/reactivate or Template delete is promised. Ticket Discussions ([#570](https://github.com/taskmigo/taskmigo/issues/570)) and Ticket-specific audit history are not integrated capabilities yet. Do not infer permissions for future operations from these rows. The language self-service exception is observed behavior consistent with the account language requirement, but the general access rules do not explicitly describe its precedence over Statements. Confirm whether this exception should remain unconditional for active signed-in Users. Any new default grants for Basic User, automatic Global membership ([#453](https://github.com/taskmigo/taskmigo/issues/453)) and initial credential onboarding ([#454](https://github.com/taskmigo/taskmigo/issues/454)) remain separate decisions or pending changes, not matrix assumptions.

## Functional Requirements

### AUTHORIZATION-FR-0009 — Manage Statements and Roles

**AUTHORIZATION-FR-0001, AUTHORIZATION-FR-0002, AUTHORIZATION-FR-0003, AUTHORIZATION-FR-0004, AUTHORIZATION-FR-0005:** Authorized managers create, list and delete Statements; create and list Roles with child relationships; replace a Role's direct Statements. A new Role requires a unique code and nonblank display name. Unknown child references and duplicate codes prevent creation; unknown Statement references leave the previous assignment set intact. Empty replacement removes direct grants without changing inheritance or other relationships. Deleting a Statement removes its assignments, not its associated Roles or Users. Reject unauthorized mutations, cycles and invalid targets/conditions (AUTHORIZATION-BR-0030). See [search](search.md). See [AUTHORIZATION-FR-0016](#authorization-fr-0016--view-change-and-delete-a-role) for changing and deleting a Role.

### AUTHORIZATION-FR-0010 — Test a draft Statement

An authorized manager tests a draft Statement without storing it or changing anyone's access. A draft has an effect, scope, action target and condition, and optionally the Roles that would receive it; without Roles it applies to every tested User. A test runs one or more inputs. Each input names a User or describes a made-up one, an action, what the request sends when a condition reads it and, when resources matter, the attributes of one resource, which does not have to exist.

For each input, the result is the decision under the current effective Statements and the decision with the draft added. Both equal the decision that the same request would receive. The result lists every Statement that covers the action, whether it allows, denies, does not match or fails, which of them decided, and every Role and Group through which the User receives it. An input without a resource is judged on the action only, and the result says so. A User, action or attribute that does not exist, or a value that does not fit its attribute, is reported on that input and does not stop the other inputs. An invalid draft is reported with its reason, and the current decision is still given.

A made-up User has a username and any number of Roles and Groups, named by code. It receives Statements from them as a stored User with the same Roles and Groups would. A Role or Group that does not exist is reported on the input.

Nothing about a test is retained, including a made-up User.

### AUTHORIZATION-FR-0011 — Create a Statement from a draft

An authorized manager stores a draft under a unique code and adds it to the chosen Roles in one step. Existing direct Statements of those Roles stay. If the draft is invalid (AUTHORIZATION-BR-0030), the code is taken or a Role does not exist, nothing is stored or assigned.

### AUTHORIZATION-FR-0012 — Record why a request was allowed or not

The ACL log keeps one entry for every request that access rules decided, whether it was allowed or not. It exists for investigation and never changes a decision, delays the response or makes a request fail. Requests that end before the rules are consulted, such as those of a visitor who is not signed in, have no entry.

An entry contains the time, the User as they were then, the action, the result and the Statements that decided it. It keeps every effective Statement with its content at that time, what it said, and every Role and Group through which the User received it. When the request concerned one resource, the entry keeps the resource attributes that a Statement compared, with their values from before the request changed them. A resource that does not exist and one that is hidden from the User are recorded differently, although the User gets the same answer. For a collection, the entry names the Statements that filtered it.

The input is kept with sensitive data masked by the [shared rules](../architecture/redaction.md): full address, request and response headers, cookie names without values, and the request body with its free text hidden.

### AUTHORIZATION-FR-0013 — Identify every request

Every response of the API carries a Request ID that is unique across restarts and servers, also when the request failed. The caller cannot choose it. The same ID names the ACL log entry, the cause of an audited change and the server's own log lines, so a User can send it to an administrator to find what happened.

### AUTHORIZATION-FR-0014 — Limit what the ACL log keeps

Entries are deleted after 30 days, or after another period set by the operator of the installation. When a User is erased for good ([USER-RETENTION-FR-0010](people.md#business-rules)), the log keeps their stable identity but loses their username, their name and the attribute values recorded about them.

### AUTHORIZATION-FR-0015 — Read the ACL log

An authorized manager lists the entries, the newest first, and filters and sorts them by Request ID, User, action, result and time. A request ID leads to exactly one entry.

For one entry, the manager sees who sent the request, its masked input and every effective Statement, split into those that took part and those that did not. Those that took part are grouped by the decision they belong to: first whether the User may call the API, then what data the request may reach. Each decision has its own result and its own deciding Statements. The second is about one resource, or about which records a collection shows; it says so when it was not reached, does not apply or found no resource. A Statement that took part allowed, denied, did not match or failed; for a collection it shows or hides the records that match its condition. One that did not take part has a reason: it covers another action or method, the request was already refused, or there was no resource to judge. When no Statement refused the request, the decision that refused it says that no Allow matched. A stored entry shows Statements as they were then, also when they were changed or deleted later.

Reading the log is itself a request, so it has entries too.

### AUTHORIZATION-FR-0016 — View, change and delete a Role

An authorized manager views one Role with its child Roles and Statements, changes its display name, description, child Roles and Statements, and deletes it. Viewing a Role shows the code, description and effect of its Statements, never the effective access of a person.

**Business rules (AUTHORIZATION-FR-0016):** The code is the Role's identity and does not change. A supplied child Role or Statement list replaces the direct assignments; omitted parts stay as they are, and an empty description clears it. All changes and their audit succeed or fail together; an unknown reference or a cycle leaves the Role unchanged. Deleting a Role removes it from every person, Group and parent Role at once and cannot be undone; its child Roles and Statements stay. A Role that Taskmigo installs can be viewed and assigned, but this requirement neither changes nor deletes it. A Role that the manager may not see reads the same as one that does not exist.

### AUTHORIZATION-FR-0017 — Give the System Operator Role

Only a User who has the System Operator Role gives it to someone else.

**Business rules (AUTHORIZATION-FR-0017):** Installed Statements decide this, like every other access. The User has the Role when it is among their effective Roles, whether it is assigned directly or comes through a Group or a parent Role. Giving it means assigning it, or a Role or Group that brings it, to a person, a Group or a Role that does not have it yet, also while that person, Group or Role is created. Anyone else is refused before anything of that change is stored. Other permissions still apply, so having the Role does not allow a change that a Statement refuses. A person, Group or Role that already has the Role keeps it when something else is changed, and this requirement does not limit removing it. A migration is not limited by it.

## User Experience

### AUTHORIZATION-UI-0001 — Access rules

Settings lists Rule (code), Description, Effect and Scope, with readable labels rather than color-only meanings. Existing page is read-only; rule creation and delete confirmation are tracked in [#449](https://github.com/taskmigo/taskmigo/issues/449).

### AUTHORIZATION-UI-0002 — Roles

Settings lists Name, Code and Description. The list, its deletion, the details, **Add role** and **Edit** work as for Groups ([GROUP-UI-0001](people.md#group-ui-0001--groups), [GROUP-UI-0002](people.md#group-ui-0002--group-details-creation-and-editing)), with the breadcrumb **Workspace / Roles / {display name}**. **Access** lists the child Roles and the Statements of the Role. A Statement shows its code, description and effect; its condition and target are not shown. Confirming a deletion says that people and Groups lose the access that these Roles give them.

### AUTHORIZATION-UI-0003 — Statement playground

Settings opens the playground from Access rules. The page has a draft, a list of named inputs beside the JSON of the selected one, and the result of the selected input. The input list shows the current decision, the decision with the draft, and whether it matches the expected decision when one is set. One action runs every input. Decisions read "Allowed" and "Not allowed", never raw condition values.

JSON input and the draft condition offer suggestions while typing: Users by name, a made-up User with Role and Group codes, actions the draft covers, resource attributes, the custom Fields of a chosen Ticket Template version including archived ones, and the Options of a Field by label. The chosen Template only guides suggestions and checks; it is not part of the decision. Errors appear at their position. An input may be duplicated or filled from an existing Ticket.

The result lists Statements with effect, source and decision, the deciding ones first and marked. Selecting a Statement opens a dialog with its description, condition, the value that each reference in the condition had in that run, and every Role and Group it comes from. Drafts and inputs are lost when the manager leaves the page. See [#633](https://github.com/taskmigo/taskmigo/issues/633).

### AUTHORIZATION-UI-0004 — ACL log

Settings lists requests with Request ID, User, action, result and time, in the layout of [People](people.md). A Request ID opens a page of its own, titled with the ID, which can be copied. The page shows the User, the input in tabs and the Statements in two tabs with their counts. Those that took part are in two numbered steps, the API call and the data, each with its result; the deciding Statements of a step come first and are marked. For a collection, the second step shows the conditions beside the Statements. Selecting a Statement opens the same dialog as in the playground. Times are in the [time zone of the account](general.md#general-fr-0004--show-times-in-the-accounts-time-zone), with seconds and their offset.

### AUTHORIZATION-UI-0005 — Request ID in errors

A message about a failed request ends with its Request ID, whatever the cause. It never gives the reason for a refusal; an administrator finds that in the ACL log.

Use [shared design](../../DESIGN.md). Navigation visibility is not a permission grant.

## Acceptance Criteria

AUTHORIZATION-AC-0004, AUTHORIZATION-AC-0005, AUTHORIZATION-AC-0006, AUTHORIZATION-AC-0007, AUTHORIZATION-AC-0008, AUTHORIZATION-AC-0009, AUTHORIZATION-AC-0010, AUTHORIZATION-AC-0011: Verify default-deny, deny precedence, invalid rules, direct/inherited access, cycles, scope restrictions, authorized membership/counts, and fresh effective grants. [Entity Audit](audit.md) is separate from the ACL log.

### AUTHORIZATION-AC-0001 — Deny overrides inherited Allow

**Given** an actor has an effective Allow through an inherited Role and an effective matching Deny,

**When** the actor requests the protected action,

**Then** access is denied regardless of which Role or Group contributed the Allow.

### AUTHORIZATION-AC-0002 — Exclude a denied resource from permitted results

**Given** an actor is allowed to list a collection and one matching resource has an applicable Object Deny,

**When** the actor filters and pages the collection,

**Then** the denied resource is absent from both items and totals, even if another rule allows it.

### AUTHORIZATION-AC-0003 — Reject invalid policy evaluation

**Given** a matching policy cannot be evaluated under its applicable scope,

**When** an actor requests the protected operation,

**Then** the system fails closed rather than treating the invalid policy as permission.

### AUTHORIZATION-AC-0012 — Reject a Statement that cannot be evaluated

**Given** an authorized manager creates a Statement whose condition contains an error,

**When** they submit it,

**Then** creation fails with the reason and position of the error, no Statement is stored, and existing access is unchanged.

### AUTHORIZATION-AC-0013 — Predict the decision of a real request

**Given** a stored Ticket, a User and a draft that is assigned to one of the User's Roles,

**When** a manager tests the draft with the attributes of that Ticket, and the draft is then stored and assigned,

**Then** the tested decision with the draft equals the access the User really receives, and testing alone changed nobody's access.

### AUTHORIZATION-AC-0014 — Create from the playground without partial changes

**Given** a draft and two chosen Roles,

**When** a manager creates the Statement,

**Then** both Roles have it in addition to their earlier Statements; and if one Role does not exist, no Statement is stored and no Role changes.

### AUTHORIZATION-AC-0015 — Find out why a request was refused

**Given** a User whose request is refused by a Deny,

**When** the response arrives,

**Then** it carries a Request ID whose log entry names that Deny as the deciding Statement and shows the request without any credential.

### AUTHORIZATION-AC-0016 — Investigate from a Request ID

**Given** a User who sends the Request ID of a refused request to a manager,

**When** the manager opens that request in the ACL log,

**Then** they see the deciding Statement, its condition with the values it compared, and every Role and Group it comes from; and a User without access to the log cannot open it.

### AUTHORIZATION-AC-0017 — Save a Role's changes

**Given** a Role with one child Role and one Statement, **when** a manager changes its name and replaces both, **then** the details show exactly the new values under the same code, and one audit event records what changed. **Given** the same edit with a child that already contains this Role, **when** it is saved, **then** nothing changes.

### AUTHORIZATION-AC-0018 — Delete a Role

**Given** a Role that is assigned to a person, **when** a manager deletes it, **then** the Role is gone and the person no longer has its access, while its child Roles and Statements still exist. **Given** an installed Role, **when** a manager requests its change or deletion under AUTHORIZATION-FR-0016, **then** it is refused and nothing changes.

### AUTHORIZATION-AC-0019 — Give the System Operator Role

**Given** an Administrator who does not have the System Operator Role, **when** they add it to a person, directly or through a Group or a Role that brings it, **then** the change is refused and nothing is stored. **Given** a System Operator, **when** they do the same for another person, **then** that person has the Role. **Given** a person who already has the Role, **when** the Administrator changes their name and gives them another Role, **then** both are saved and the System Operator Role stays.
