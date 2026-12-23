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
- **AUTHORIZATION-BR-0009, AUTHORIZATION-BR-0010, AUTHORIZATION-BR-0001, AUTHORIZATION-BR-0002, AUTHORIZATION-BR-0003:** Request rules may consider permitted user identity and action context; Object rules may additionally consider supported resource attributes. Do not expose credentials, secrets or private system state as rule inputs. Conditions must use allowed features and produce valid decisions. Expression syntax belongs to the engineering integration contract.
- **AUTHORIZATION-BR-0030:** Creating a Statement succeeds only if its target and condition can be evaluated for every action it covers. Otherwise reject it, explain what is wrong and where in the condition when known, and store nothing. A Statement that became invalid after it was stored still grants nothing, and operators can identify it from the denial. See [#630](https://github.com/taskmigo/taskmigo/issues/630).

### Installed access defaults

The default managed roles are Basic User, System Operator and Administrator. These are ordinary policy-controlled Roles, not bypass identities. The Global Group has Basic User; the protected System User has System Operator and belongs to Global; admin has Administrator and belongs to Global. The only Statements of Basic User let a Ticket's creator request that Ticket's history ([AUDIT-FR-0012](audit.md#audit-fr-0012--browse-ticket-audit-history)); the Administrator role has a Deny so that it sees history only for Tickets it created. Its description is not evidence of any other allowed operation. See [User registration](people.md#user-fr-0004--register-a-user) for current initial membership and the pending default-Global change.

System Operator and Administrator have broad action grants and read visibility through their configured rules, subject to explicit denies, target-specific mutation rules and business invariants. The installed Administrator rule excludes System User from the People collection; System Operator can see that account. Both roles also hide the signed-in User from the People collection. Only System Operator may read another person's effective Statements ([USER-UI-0004](people.md#user-ui-0004--effective-statements)); the installed Administrator rules deny it. Both may update Tickets under the installed rules, but neither may delete the protected System User or repeat retained-user deletion. Other object mutations require their applicable allow rules; do not infer blanket permission from a role name.

## Functional Requirements

### AUTHORIZATION-FR-0009 — Manage Statements and Roles

**AUTHORIZATION-FR-0001, AUTHORIZATION-FR-0002, AUTHORIZATION-FR-0003, AUTHORIZATION-FR-0004, AUTHORIZATION-FR-0005:** Authorized managers create, list and delete Statements; create and list Roles with child relationships; replace a Role's direct Statements. A new Role requires a unique code and nonblank display name. Unknown child references and duplicate codes prevent creation; unknown Statement references leave the previous assignment set intact. Empty replacement removes direct grants without changing inheritance or other relationships. Deleting a Statement removes its assignments, not its associated Roles or Users. Reject unauthorized mutations, cycles and invalid targets/conditions (AUTHORIZATION-BR-0030). See [search](search.md). No generic Role detail/edit/delete or independent authorization-decision ledger is promised.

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

### AUTHORIZATION-AC-0012 — Reject a Statement that cannot be evaluated

**Given** an authorized manager creates a Statement whose condition contains an error,

**When** they submit it,

**Then** creation fails with the reason and position of the error, no Statement is stored, and existing access is unchanged.
