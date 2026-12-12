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

Authorized managers configure Statements, Roles and direct grants to Users and Groups. A Statement is a stable uniquely coded rule with optional description, Allow or Deny effect, action target and nonblank condition. Roles group grants and may inherit child Roles; Groups contribute effective subjects. Access depends on effective rules, not the name of a Role.

## Actors and Permissions

Authorized managers create and manage Statements and Roles and replace eligible direct grants. Every actor is subject to effective permission decisions; no Role name bypasses a deny.

## Business Model

A Statement describes a unique code, effect, scope, action target and condition. A Role has stable identity, unique code, display name, optional description, direct Statements and optional child Roles. A User may receive grants directly, through Roles or through Groups; the effective grant set includes reachable assignments without counting duplicates as additional privileges.

## Business Rules

### Effective permissions

- **STMT-001–007, AUTH-FR-001–002, STATE-001–002:** Direct and inherited Role/Group grants contribute to effective Statements. Role child links refer to existing Roles and cannot form cycles. Managed rules retain stable identity by code; runtime creation requires unique code. Rules target an action in Request scope (whether the action is permitted) or Object scope (which resources are permitted). A structurally valid Statement can be stored before semantic validity is established. A stored invalid policy must never grant access. Action targeting matches the complete action path without query parameters and the exact method or the explicit all-methods wildcard; a malformed or unsupported target grants nothing (POLICY-005).
- **REQ-001–003, SEC-001–003, RES-003, POLICY-003, QUAL-001:** Deny by default. At least one matching effective Allow must be true; any matching Deny overrides all Allows. Invalid conditions, missing identity information and evaluation failure deny rather than grant. Use current effective rules on each new operation, consistently for its action and resource checks. An action allowance does not grant access to every resource.
- **OBJ-001–005, AUTH-API-006:** A resource is visible/mutable only if at least one matching Object Allow permits it and no matching Deny excludes it. Unknown attributes, unsupported operators and invalid comparisons fail closed. Filters, sorting and pagination cannot bypass visibility. Unauthorized records do not contribute to totals or targeted mutations. Neither Administrator nor System Operator has implicit unguarded access.
- **POLICY-001–002, INPUT-001–003:** Request rules may consider permitted user identity and action context; Object rules may additionally consider supported resource attributes. Do not expose credentials, secrets or private system state as rule inputs. Conditions must use allowed features and produce valid decisions. Expression syntax belongs to the engineering integration contract.

### Installed access defaults

The default managed roles are Basic User, System Operator and Administrator. These are ordinary policy-controlled Roles, not bypass identities. The Global Group has Basic User; the protected System User has System Operator and belongs to Global; admin has Administrator and belongs to Global. Basic User has no configured Statements of its own. Its description is not evidence of any particular allowed operation. See [User registration](people.md#id-fr-001--register-a-user) for current initial membership and the pending default-Global change.

System Operator and Administrator have broad action grants and read visibility through their configured rules, subject to explicit denies, target-specific mutation rules and business invariants. The installed Administrator rule excludes System User from the People collection; System Operator can see that account. Both may update Tickets under the installed rules, but neither may delete the protected System User or repeat retained-user deletion or change retained-user direct Statements. Other object mutations require their applicable allow rules; do not infer blanket permission from a role name.

## Functional Requirements

### AUTH-FR-003 — Manage Statements, Roles and direct grants

**AUTH-API-001–005:** Authorized managers create, list and delete Statements; create and list Roles with child relationships; replace a Role's direct Statements or an eligible User's direct Statements. A new Role requires a unique code and nonblank display name. Unknown child references and duplicate codes prevent creation; unknown Statement references leave the previous assignment set intact. Empty replacement removes direct grants without changing inheritance or other relationships. Deleting a Statement removes its assignments, not its associated Roles or Users. Reject unauthorized mutations, cycles and invalid targets/conditions at their applicable structural or evaluation boundary. See [search](search.md). No generic Role detail/edit/delete or independent authorization-decision ledger is promised.

## User Experience

### AUTH-UI-001 — Access rules

Settings lists Rule (code), Description, Effect and Scope, with readable labels rather than color-only meanings. Existing page is read-only; rule creation and delete confirmation are tracked in [#449](https://github.com/taskmigo/taskmigo/issues/449).

### AUTH-UI-002 — Roles

Settings lists Name, Code and Description. Existing view is read-only; Role creation and direct assignment screens are tracked in [#449](https://github.com/taskmigo/taskmigo/issues/449). Use aligned desktop columns, responsive compact rows, pagination, clear loading/empty/error/denied states and recovery where possible. No separate canonical screenshots exist; [Settings](../design/screens/settings/desktop-light.webp) shows entry navigation.

Use [shared design](../../DESIGN.md). Navigation visibility is not a permission grant.

## Acceptance Criteria

AUTH-VER-001–008: Verify default-deny, deny precedence, invalid rules, direct/inherited access, cycles, scope restrictions, authorized membership/counts, fresh effective grants and absence of an independent decision-log capability. [Entity Audit](audit.md) is separate. Legacy LOG-API-001–003, LOG-001–005 and LOG-DATA-001–002 are withdrawn.

### AUTH-AC-001 — Deny overrides inherited Allow

**Given** an actor has an effective Allow through an inherited Role and an effective matching Deny,

**When** the actor requests the protected action,

**Then** access is denied regardless of which Role or Group contributed the Allow.

### AUTH-AC-002 — Exclude a denied resource from permitted results

**Given** an actor is allowed to list a collection and one matching resource has an applicable Object Deny,

**When** the actor filters and pages the collection,

**Then** the denied resource is absent from both items and totals, even if another rule allows it.

### AUTH-AC-003 — Reject invalid policy evaluation

**Given** a matching policy cannot be evaluated under its applicable scope,

**When** an actor requests the protected operation,

**Then** the system fails closed rather than treating the invalid policy as permission.
