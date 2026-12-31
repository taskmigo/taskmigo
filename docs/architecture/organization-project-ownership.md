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

One Taskmigo Instance is one deployment. Organization and Project are business ownership boundaries within that deployment; they are not tenants. Organizations form a hierarchy of at most five levels. A Project is one work scope with one or more owning Organizations and any number of contributing ones. The hierarchy describes how companies relate and carries no ownership, permission or data. Tenant routing, database-per-Project, and independent deployments are outside this model.

The Organization module owns Organization and Project aggregates, the rules of the hierarchy, the check whether an owner accepts changes, and their persistence contracts. The migration application owns first-install and historical upgrade orchestration. Flyway in the database module owns the schema. Web and SDK manage Organizations and their work ([Addressing](#authorization-and-addressing)), and Projects with their members and their work.

## Ownership identity

Organization and Project have stable UUID identities and canonical keys of one to 100 lowercase ASCII letters or digits separated by single hyphens. Inputs are trimmed and lowercased before validation. Organization keys are unique in the Instance. A Project key is unique among the Projects in which an Organization takes part; the same key can exist where no Organization would see both. Project names are display values and are not identifiers.

The default Organization uses the fixed ID 00000000-0000-5000-8000-000000000001, key default, and display name Default Organization. Migration ensures that this Organization exists, keeps its changed name and parent, and does not create a Project.

Scope-owned tables use organization_id as a required foreign key. Tickets, Ticket Fields and Ticket Types also have project_id as an optional foreign key, and a null project_id means Organization-owned data. When it is present, a composite foreign key (project_id, organization_id) references (id, organization_id) on projects. For a Project, `organization_id` is the Organization in which it was created ([Shared Projects](#shared-projects)). Child records inherit the owner of their root resource and cannot be reassigned independently. The database derives owner_id from the two, the Project or else the Organization. No two owners share one, so registry keys are unique per owner_id, a composite foreign key (ticket_type_id, owner_id) prevents a Ticket from using a Type of another Organization or Project, and every query names the owner by this one column. Ownership is fixed at creation in V1; hard deletion and cross-scope transfer are unsupported.

### Alternatives considered

| Choice                                               | Decision and consequence                                                                                                                                                                 |
| ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Polymorphic owner type plus owner ID                 | Rejected because one ordinary foreign key cannot prove that a referenced Organization or Project exists.                                                                                 |
| Generic Scope row for every Organization and Project | Rejected because it adds another persisted identity and type mapping without helping resource modules express direct Organization ownership.                                             |
| Required Organization ID plus optional Project ID    | Chosen because existing resources can stay directly Organization-owned, Project-owned rows still carry their root Organization, and a composite foreign key prevents mismatched parents. |

Each resource-owning module must apply the chosen foreign keys, carry owner context through child records, and use scope predicates in every query and authorization path. The database proves owner existence and parent consistency; it does not replace ACL checks.

OwnershipContext is the immutable shape for one Organization ID and an optional Project ID. It says who owns work and is no proof of authorization. Web turns the access scope in which a request was decided into it, so work can only be reached in the Organization whose access rules allowed it, and request adapters never deserialize caller input into it. Every operation of the Ticket module takes it as a parameter, so no operation can forget the owner, and the module checks once more inside each changing transaction that the owner accepts changes.

### Shared Projects

`project_organizations` holds which Organizations take part in a Project and as what; it is the only source of that. `projects.organization_id` is the Organization in which the Project was created. It never changes, and it only fills the `organization_id` of what the Project stores, so that sharing moves, copies and renames no row. It gives that Organization no ownership: after it has left, the Project and its work stay as they are. `OwnershipContext` of a Project always carries this identity, whichever Organization a request selected.

The participation row repeats the Project key, held equal by a foreign key to (id, project_key), so that a unique constraint keeps one key per Organization also when two requests join at once. Open invitations are rows of `project_invitations`; answered and withdrawn ones are deleted, and the audit history of the Project keeps what happened.

| Choice                                                     | Decision and consequence                                                                                                                                   |
| ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Project-owned rows without any Organization                | Rejected for now: every work, membership and access table and each query would change for an identity that decides nothing. It can be done before release. |
| Move the Project's rows to the next owner when one leaves  | Rejected: a large rewrite of history under concurrent work, for no difference that a user can see.                                                         |
| Keep the creating Organization as a fixed storage identity | Chosen: ownership lives in one table, and the existing constraints between a Project and its work stay valid.                                              |

A change of participation locks the Project row exclusively, and a change of work, members or access rules locks it shared. A Project accepts changes while it is active and one of its owners is; such a change locks the row of one active owner, so that archiving waits for it. The Organization in the address of a request does not decide this.

Representations are rows of `project_representations`, each a child of one membership of the Project, so that they can never outlast it. The identity module owns them. Because identity depends on the organization module and not the other way round, the end of a participation reaches them through the `ProjectParticipationListener` port, which runs in the same transaction while the Project row is locked. A change of a representation takes the same shared Project lock as a change of a membership, so that it cannot pass an Organization that is leaving.

## Resource ownership inventory

| Owner                   | Resources                                                                                                                                                                                                                       |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Organization or Project | Tickets and their comments, attachments, history and custom values; Ticket Fields, Types, Templates and versions; scope configuration; Groups, Roles, membership assignments and Statements; business audit and ACL log entries |
| Taskmigo Instance       | User accounts and credentials, service identities, OAuth clients and browser sessions; System User and managed runtime configuration; schema, database infrastructure, and system-wide retention policy                         |

Tickets, discussions, comments, custom values, Ticket Fields, Types and Templates belong to an Organization or to a Project. Groups, Roles, Statements and grants belong to an [access scope](access-scopes.md), and an entry of the ACL log names the one in which the request was decided. Memberships belong to an Organization or a Project, engagements to an Organization, and both are recorded apart from access, as [People](../product/people.md) describes.

Identity records remain shared. A User's membership assignment is scope-owned and does not imply membership in another scope. An Organization or Project does not gain access merely because an underlying identity or deployment resource is shared. A resource's association and all query, search, aggregate, history and audit paths must use the same owner context.

## Authorization and addressing

Scope ownership is a mandatory predicate in addition to the existing Request and Object authorization decisions. The Authorization Statement enum Scope means REQUEST, OBJECT or DELEGATION; it does not identify an Organization or Project. [Access scopes](access-scopes.md) describes how the access rules of an Organization or a Project are selected and decided. Scope selection is resolved before the resource operation and checked with current ACL rules.

An Organization administrator can create Projects with their initial administrators, and archive, restore and rename those that the Organization owns. That administrative authority does not grant permission to read or mutate Project work. Project administrators act only within their Project. No permission inheritance crosses Organization and Project boundaries in V1.

### Reading across the hierarchy

The [Organization directory](../product/workspace.md#workspace-br-0006--read-across-the-hierarchy-without-joining-it) is the one read that spans access scopes. The request itself is decided in the selected Organization. `DirectorySources` then asks `AccessibleScopes` for the decision that the ordinary list of each Organization below, and of each of their Projects, would make, reading the caller's Statements and the custom Fields of all those scopes together, and derives the Object conditions of each permitted source from its own decision. The identity module lets the database find, count and page the people whom those sources show, and reads the records of one page together; Projects are found and paged by the database in the same way. Nothing is inherited from the parent and nothing is stored: the hierarchy, participations and permissions of the moment of the request decide. The number of queries does not grow with the number of sources, except that a source with Object conditions of its own adds a condition to the people search and a check of the people on the page. To decide which members it may show, the people view reads only the Projects that an Allow of the caller can open; an Allow for all Projects makes it read every Project of the permitted sources.

### Addressing an Organization

The Organization is addressed by the query parameter organizationId on the existing work routes. Without it, a request works in the default Organization, so existing clients keep working. A Project is addressed by projectId beside organizationId. A handler declares that it works on work with a parameter `@SelectedWorkOwner OwnershipContext`. Its access is then decided in the [access scope](access-scopes.md#selecting-a-scope) of the selected Organization or Project, before the handler runs, and the parameter holds exactly the owner of that decision. An unknown, malformed or repeated selection gives the same 403 as missing permission and never falls back to the default Organization.

| Choice                                    | Decision and consequence                                                                                                                                    |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Path prefix `/organizations/{id}/tickets` | Rejected because Statements match on paths: an existing Deny on `/tickets` would not match, and the default Organization would need a second set of routes. |
| Request header                            | Rejected because the scope would be missing from links, logs and the ACL log, and a cache could mix the answers of two Organizations.                       |
| Selected Organization in the session      | Rejected because two browser tabs would share it, and a late change could be stored in the wrong Organization.                                              |
| Query parameter `organizationId`          | Chosen: a Statement names the same action in every Organization, the address names the scope, and each request stands alone.                                |

Object Statements can name Ticket Fields. The authorization module asks for the Fields of an access scope through its port `AccessScopeFields`, which the Ticket module implements, so a policy is compiled for the Organization or Project in which the request is decided. A Statement can be created with a custom Field only when it applies to that one scope. A policy that names a Field which the scope does not have, or has with another type, cannot be evaluated and refuses access. The ACL log keeps the context of each request and explains the decision with the same Fields.

### In the browser

The address of a page of an Organization starts with `/org/` and its key, that of a page of a Project continues with `/project/` and the key of the Project, and that of a page of the Instance starts with `/instance`, so links, tabs and the browser history keep their scope. The client turns the key into the identity of the Organization and reads nothing of it until it knows that identity; a key it cannot find is asked for as an unknown identity, so the server refuses it. The SDK adds the identity to every call about work and about access rules (`withOrganization`, and `withProject` on the pages of a Project), so no feature can forget it. The pages of work are the same in an Organization and in a Project: they have one route, and only the address and the selected identities differ. Pages about access always select one, also the default Organization, because without a selection these calls mean the Instance. Work outside the default Organization, and work of every Project, has a query cache of its own, which ends with the selection. Data of one owner can therefore not appear in another one, not even for a moment or from a late answer.

## Lifecycle

Organizations are never deleted. An Organization without an active child can be archived and restored, except for the default Organization. An archived one, and its work, stays readable and refuses every change.

All changes of Organizations take a lock on the row of the default Organization, because it always exists. The checks for cycles, levels and archived parents therefore see a hierarchy that nobody else is changing, on any number of servers. A change of work or of access rules in an Organization takes a shared lock on its row. In a Project it takes one on the row of the Project and then on the row of one active owner ([Shared Projects](#shared-projects)). Archiving therefore waits for what is being saved, and later changes are refused. Changes of work never wait for each other. Work in the default Organization takes no lock, because it cannot be archived.

Projects start active. Creation gives each named administrator, who may be the creator, an explicit Project-administrator grant and provisions only the Project's declared defaults inside that Project; it copies no Organization membership, grant, resource, role, access rule or configuration. An authorized Organization administrator may provision additional initial Project administrators. That lifecycle authority does not grant access to Project work.

An authorized Organization administrator can archive and restore a Project. Archiving retains identity, resources, ACL and history. Users who retain read permission may read archived Project data, but resource, membership, ACL and configuration mutations are refused while archived. Projects and their resources cannot be moved or deleted in V1; a change of owners moves nothing.

The first installation creates the deterministic default Organization without requiring a Project. An installed database with the current schema receives it through a stable versioned UpgradeStep. Fresh installations baseline historical UpgradeSteps after install steps, so the first-install path and the existing-install path both call the same idempotent provisioning contract.

This change amends V1__schema.sql while the application is pre-release. Earlier pre-release database checksums are intentionally unsupported by repository policy; reset those development databases or plan a separately approved migration. This is not a blanket promise to upgrade every pre-release database. Published schema and UpgradeStep semantics become immutable after the first public release.

## Delivery boundaries

[#713](https://github.com/taskmigo/taskmigo/issues/713) owns the hierarchy, archiving, addressing, the Ticket module's isolation and access to it, on top of the access scopes of [#702](https://github.com/taskmigo/taskmigo/issues/702). [#704](https://github.com/taskmigo/taskmigo/issues/704) owns direct Organization memberships and engagements. [#703](https://github.com/taskmigo/taskmigo/issues/703) owns Project lifecycle, initial membership provisioning and Project-owned work; its pages for the Groups, Roles and access rules of a Project are still to come. No Project resource endpoint is exposed before scoped authorization and owner checks are implemented and verified.

Source owners: [server module graph](../../server/settings.gradle.kts), [Flyway schema](../../server/modules/database/src/main/resources/db/migration/V1__schema.sql), [migration pipeline](../../server/apps/migration/src/main/java/io/taskmigo/migration/MigrationPipeline.java), and [migration lifecycle](migration-lifecycle.md).
