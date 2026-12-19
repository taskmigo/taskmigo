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

- **AUTHORIZATION-BR-0023, AUTHORIZATION-BR-0024, AUTHORIZATION-BR-0025, AUTHORIZATION-BR-0026, AUTHORIZATION-BR-0027, AUTHORIZATION-BR-0028, AUTHORIZATION-BR-0029, AUTHORIZATION-FR-0007, AUTHORIZATION-FR-0008, AUTHORIZATION-BR-0021, AUTHORIZATION-BR-0022, AUTHORIZATION-BR-0012:** Direct and inherited Role/Group grants contribute to effective Statements. Role child links refer to existing Roles and cannot form cycles. Managed rules retain stable identity by code; runtime creation requires unique code. Rules target an action in Request scope (whether the action is permitted) or Object scope (which resources are permitted). A structurally valid Statement can be stored before semantic validity is established. A stored invalid policy must never grant access. Action targeting matches the complete action path without query parameters and the exact method or the explicit all-methods wildcard; a malformed or unsupported target grants nothing (AUTHORIZATION-BR-0012).
- **AUTHORIZATION-BR-0014, AUTHORIZATION-BR-0015, AUTHORIZATION-BR-0016, AUTHORIZATION-BR-0018, AUTHORIZATION-BR-0019, AUTHORIZATION-BR-0020, AUTHORIZATION-BR-0017, AUTHORIZATION-BR-0011, AUTHORIZATION-BR-0013:** Deny by default. At least one matching effective Allow must be true; any matching Deny overrides all Allows. Invalid conditions, missing identity information and evaluation failure deny rather than grant. Use current effective rules on each new operation, consistently for its action and resource checks. An action allowance does not grant access to every resource.
- **AUTHORIZATION-BR-0004, AUTHORIZATION-BR-0005, AUTHORIZATION-BR-0006, AUTHORIZATION-BR-0007, AUTHORIZATION-BR-0008, AUTHORIZATION-FR-0006:** A resource is visible/mutable only if at least one matching Object Allow permits it and no matching Deny excludes it. Unknown attributes, unsupported operators and invalid comparisons fail closed. Filters, sorting and pagination cannot bypass visibility. Unauthorized records do not contribute to totals or targeted mutations. Neither Administrator nor System Operator has implicit unguarded access.
- **AUTHORIZATION-BR-0009, AUTHORIZATION-BR-0010, AUTHORIZATION-BR-0001, AUTHORIZATION-BR-0002, AUTHORIZATION-BR-0003:** Request rules may consider permitted user identity and action context; Object rules may additionally consider supported resource attributes. Do not expose credentials, secrets or private system state as rule inputs. Conditions must use allowed features and produce valid decisions. Expression syntax belongs to the engineering integration contract.

### Installed access defaults

The default managed roles are Basic User, System Operator and Administrator. These are ordinary policy-controlled Roles, not bypass identities. The Global Group has Basic User; the protected System User has System Operator and belongs to Global; admin has Administrator and belongs to Global. Basic User has no configured Statements of its own. Its description is not evidence of any particular allowed operation. See [User registration](people.md#user-fr-0004--register-a-user) for current initial membership and the pending default-Global change.

System Operator and Administrator have broad action grants and read visibility through their configured rules, subject to explicit denies, target-specific mutation rules and business invariants. The installed Administrator rule excludes System User from the People collection; System Operator can see that account. Both roles also hide the signed-in User from the People collection. Both may update Tickets under the installed rules, but neither may delete the protected System User or repeat retained-user deletion. Other object mutations require their applicable allow rules; do not infer blanket permission from a role name.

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

**AUTHORIZATION-FR-0001, AUTHORIZATION-FR-0002, AUTHORIZATION-FR-0003, AUTHORIZATION-FR-0004, AUTHORIZATION-FR-0005:** Authorized managers create, list and delete Statements; create and list Roles with child relationships; replace a Role's direct Statements. A new Role requires a unique code and nonblank display name. Unknown child references and duplicate codes prevent creation; unknown Statement references leave the previous assignment set intact. Empty replacement removes direct grants without changing inheritance or other relationships. Deleting a Statement removes its assignments, not its associated Roles or Users. Reject unauthorized mutations, cycles and invalid targets/conditions at their applicable structural or evaluation boundary. See [search](search.md). No generic Role detail/edit/delete or independent authorization-decision ledger is promised.

## User Experience

### AUTHORIZATION-UI-0001 — Access rules

Settings lists Rule (code), Description, Effect and Scope, with readable labels rather than color-only meanings. Existing page is read-only; rule creation and delete confirmation are tracked in [#449](https://github.com/taskmigo/taskmigo/issues/449).

### AUTHORIZATION-UI-0002 — Roles

Settings lists Name, Code and Description. Existing view is read-only; Role creation and direct assignment screens are tracked in [#449](https://github.com/taskmigo/taskmigo/issues/449). Use aligned desktop columns, responsive compact rows, pagination, clear loading/empty/error/denied states and recovery where possible. No separate canonical screenshots exist; [Settings](../design/screens/settings/desktop-light.webp) shows entry navigation.

Use [shared design](../../DESIGN.md). Navigation visibility is not a permission grant.

## Acceptance Criteria

AUTHORIZATION-AC-0004, AUTHORIZATION-AC-0005, AUTHORIZATION-AC-0006, AUTHORIZATION-AC-0007, AUTHORIZATION-AC-0008, AUTHORIZATION-AC-0009, AUTHORIZATION-AC-0010, AUTHORIZATION-AC-0011: Verify default-deny, deny precedence, invalid rules, direct/inherited access, cycles, scope restrictions, authorized membership/counts, fresh effective grants and absence of an independent decision-log capability. [Entity Audit](audit.md) is separate.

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
