---
type: Architecture
title: "Organization and Project ownership"
description: "Persisted business scopes, resource ownership, authorization context and lifecycle."
tags:
  - organization
  - project
  - ownership
---

# Organization and Project ownership

## Decision

One Taskmigo Instance is one deployment. Organization and Project are business ownership boundaries within that deployment; they are not tenants. V1 supports Organizations as roots and Projects as children. Nested Organizations, tenant routing, database-per-Project, and independent deployments are outside this model.

The Organization module owns Organization and Project aggregates and their persistence contracts. The migration application owns first-install and historical upgrade orchestration. Flyway in the database module owns the schema. Web and SDK expose no Project resource endpoints in this foundation step.

## Ownership identity

Organization and Project have stable UUID identities and canonical keys of one to 100 lowercase ASCII letters or digits separated by single hyphens. Inputs are trimmed and lowercased before validation. Organization keys are unique in the Instance. A Project key is unique inside its Organization; the same key can exist in another Organization. Project names are display values and are not identifiers.

The default Organization uses the fixed ID 00000000-0000-5000-8000-000000000001, key default, and display name Default Organization. Migration ensures exactly that Organization exists and does not create a Project.

Future scope-owned tables use organization_id as a required foreign key and project_id as an optional foreign key. A null project_id means Organization-owned data. When it is present, a composite foreign key (project_id, organization_id) references (id, organization_id) on projects; this prevents a Project from being paired with the wrong Organization. Child records inherit the owner of their root resource and cannot be reassigned independently. Ownership is fixed at creation in V1; hard deletion and cross-scope transfer are unsupported.

### Alternatives considered

| Choice                                               | Decision and consequence                                                                                                                                                                 |
| ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Polymorphic owner type plus owner ID                 | Rejected because one ordinary foreign key cannot prove that a referenced Organization or Project exists.                                                                                 |
| Generic Scope row for every Organization and Project | Rejected because it adds another persisted identity and type mapping without helping resource modules express direct Organization ownership.                                             |
| Required Organization ID plus optional Project ID    | Chosen because existing resources can stay directly Organization-owned, Project-owned rows still carry their root Organization, and a composite foreign key prevents mismatched parents. |

Each resource-owning module must apply the chosen foreign keys, carry owner context through child records, and use scope predicates in every query and authorization path. The database proves owner existence and parent consistency; it does not replace ACL checks.

OwnershipContext is the immutable shape for one Organization ID and an optional Project ID. In this foundation change it is not proof of authorization or a trusted resolved context: its record constructor and factories can accept arbitrary IDs, and no resource operation consumes it. A future trusted resolver must load the selected Organization and Project, verify their parent relationship, check the actor's current authorization, and only then construct the context. Request adapters must never deserialize caller input into it. The scoped resolver belongs to the dependent authorization work.

## Resource ownership inventory

| Owner                   | Resources                                                                                                                                                                                                                       |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Organization or Project | Tickets and their comments, attachments, history and custom values; Ticket Fields, Types, Templates and versions; scope configuration; Groups, Roles, membership assignments and Statements; business audit and ACL log entries |
| Taskmigo Instance       | User accounts and credentials, service identities, OAuth clients and browser sessions; System User and managed runtime configuration; schema, database infrastructure, and system-wide retention policy                         |

Identity records remain shared. A User's membership assignment is scope-owned and does not imply membership in another scope. An Organization or Project does not gain access merely because an underlying identity or deployment resource is shared. A resource's association and all query, search, aggregate, history and audit paths must use the same owner context.

## Authorization and addressing

Scope ownership is a mandatory predicate in addition to the existing Request and Object authorization decisions. The Authorization Statement enum Scope means REQUEST or OBJECT; it does not identify an Organization or Project. Scope selection is resolved before the resource operation and checked with current ACL rules.

An Organization administrator can create, archive, restore and provision initial Project administrators. That administrative authority does not grant permission to read or mutate Project work. Project administrators act only within their Project. No permission inheritance crosses Organization and Project boundaries in V1.

### Proposed administrative authority for scoped authorization

This table specifies the least-privilege boundary for #702. Each operation still needs its applicable Request and Object authorization; an administrator label is not a bypass. The existing installed System Operator and Administrator grants, denies, and protected-account rules remain in force for existing instance operations and the default Organization. They are not copied to Projects.

| Authority    | Permitted operations when explicitly authorized                                                                                                                             | Boundary                                                                                                                                                                                                                 |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Instance     | Manage shared User identities, credentials and lifecycle, sessions, service identities, and system-wide configuration and retention.                                        | A scoped membership or Project role cannot confer these permissions. Existing credential eligibility, retention and System Operator assignment rules continue to apply.                                                  |
| Organization | Manage Organization-owned membership, Groups, Roles, Statements and resources. Create, archive and restore its Projects and provision their initial Project administrators. | Project lifecycle authority does not expose Project membership, ACLs or work and does not authorize arbitrary Project administration. An initial administrator grant names the specific Project and principal.           |
| Project      | Manage membership, Groups, Roles, Statements and resources in that exact Project.                                                                                           | The authority cannot change a shared User profile, credential, session or status, grant instance rights, or access the parent or another Project. Archived Projects permit authorized reads but refuse scoped mutations. |

Project creation gives its creator an explicit administrator grant in that Project, as required by WORKSPACE-BR-0002; provisioning additional initial administrators is the only Organization-to-Project grant bridge. Neither bridge copies Organization ACLs or implies access to Project work. A Project administrator cannot create a policy or assignment that authorizes instance operations or another owner, even when a policy path matches such an operation. Existing unscoped routes retain the default Organization behavior, including current managed rules; an explicitly scoped request must never use those rules as a fallback.

Existing unscoped workspace operations resolve to the default Organization to preserve current behavior. A future scoped API addresses the Organization and, when applicable, the Project explicitly. Missing required scope, unknown owner, a Project paired with another Organization, and denied access all fail closed; unauthorized scope identity is not disclosed. Invalid scope never falls back to an Organization, another Project, or the default Organization. No route or endpoint is added until scoped ACL and resource-owner checks are implemented and verified.

## Lifecycle

Organizations are roots and are not hard-deleted or archived in V1. Projects start active. Creation gives the creator an explicit Project-administrator grant and provisions only the Project's declared defaults inside that Project; it copies no Organization membership, grant, resource, role, access rule or configuration. An authorized Organization administrator may provision additional initial Project administrators. That lifecycle authority does not grant access to Project work.

An authorized Organization administrator can archive and restore a Project. Archiving retains identity, resources, ACL and history. Users who retain read permission may read archived Project data, but resource, membership, ACL and configuration mutations are refused while archived. Projects and their resources cannot be transferred or deleted in V1.

The first installation creates the deterministic default Organization without requiring a Project. An installed database with the current schema receives it through a stable versioned UpgradeStep. Fresh installations baseline historical UpgradeSteps after install steps, so the first-install path and the existing-install path both call the same idempotent provisioning contract.

This change amends V1__schema.sql while the application is pre-release. Earlier pre-release database checksums are intentionally unsupported by repository policy; reset those development databases or plan a separately approved migration. This is not a blanket promise to upgrade every pre-release database. Published schema and UpgradeStep semantics become immutable after the first public release.

## Delivery boundaries

The Organization module exposes domain models, query contracts, the immutable ownership-context shape and default-Organization provisioning to trusted application consumers. #701 defines the context preconditions but does not resolve untrusted selections, construct a trusted context at runtime, or make a Project ID sufficient authorization. #702 owns runtime scope resolution, current ACL validation and trusted-context construction before operations consume it. #703 owns Project lifecycle and initial membership provisioning. Resource association, scoped endpoint addressing and UI selection remain in their dependent resource tickets. No Project resource endpoint is exposed before scoped authorization and owner checks are implemented and verified.

Source owners: [server module graph](../../server/settings.gradle.kts), [Flyway schema](../../server/modules/database/src/main/resources/db/migration/V1__schema.sql), [migration pipeline](../../server/apps/migration/src/main/java/io/taskmigo/migration/MigrationPipeline.java), and [migration lifecycle](migration-lifecycle.md).
