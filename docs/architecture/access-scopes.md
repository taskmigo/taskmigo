---
type: Architecture
title: "Access scopes"
description: "How access rules of the Instance, an Organization and a Project are kept apart, selected, decided and given."
tags:
  - architecture
  - security
  - authorization
---

# Access scopes

An access scope is the Instance, one Organization or one Project. It owns Groups, Roles, Statements and the grants of Users in it. The rules that this design carries out are in [Access control](../product/access.md#access-scopes); [Organization and Project ownership](organization-project-ownership.md) describes the business scopes themselves.

```mermaid
flowchart LR
    selection["Selection in the query"] --> resolve["Resolve and check"]
    resolve -->|"unknown or refused"| refused["403"]
    resolve --> statements["Statements of the Instance and of this scope that apply here"]
    statements --> request["Request decision"]
    request --> object["Object decision"]
    object --> change["Change of access"]
    change --> judge{"Gives access"}
    judge -->|"no"| store["Store and audit"]
    judge -->|"yes"| delegation["Delegation decision"]
    delegation --> store
```

## Ownership

- **The owner is part of the identity.** `access_scopes` has one row per scope that is set up. Groups, Roles and Statements carry its key, and triggers in the [schema](../../server/modules/database/src/main/resources/db/migration/V1__schema.sql) refuse a relation across two scopes and a change of owner.
- **Owning and applying are separate.** A Statement stores who owns it and where it counts: one scope, every scope of a type, or all. Only the Instance may own a Statement that counts elsewhere, which the database checks too.
- **Access rules have a scope row, other resources do not.** The [ownership decision](organization-project-ownership.md#alternatives-considered) gives resources an Organization ID and an optional Project ID. Access rules also belong to the Instance, which has neither. One row per scope lets a composite foreign key prove the owner in all three cases, and is what a change of access locks.
- **Codes are unique in their scope.** Whoever looks something up by code names the scope as well.

## Selecting a scope

A request names the scope in the query parameters `organizationId` and `projectId`. Without them the operation belongs to the Instance.

- **Work needs no selection.** A handler with a [`@SelectedWorkOwner`](../../server/apps/web/src/main/java/io/taskmigo/web/security/accessscope/SelectedWorkOwner.java) parameter is decided in the selected Organization or Project, and in the default Organization without a selection.
- **Any other handler opts in** with an [`@SelectedAccessScope`](../../server/apps/web/src/main/java/io/taskmigo/web/security/accessscope/SelectedAccessScope.java) parameter. An operation without either refuses every selection, so a new operation cannot answer from the Instance by mistake.
- **The selection is read from the raw query**, before the controller. An empty, repeated or contradicting value is refused.
- **Every refused selection looks the same**, and like a request without permission. An unknown Organization can therefore not be told from one without access.
- **An archived scope can only be read.** Changing its access rules is refused like missing permission. A change of work in an archived Organization or Project passes the decision and is then refused as a conflict, so that a person who may work there learns why.

## Deciding

A Statement counts when the User has it, directly or not, and it applies to the selected scope. Only the Instance can own a Statement that applies elsewhere, so what the User has in a third scope never counts. Request and Object decisions then work as before, with Deny first. A condition that asks for Roles sees those of the scope that owns the Statement, so two Roles with the same code cannot be mistaken for each other.

The Organizations that a User can open are those in which one of the lists of work or access rules would be allowed. [`AccessibleScopes`](../../server/modules/authorization/src/main/java/io/taskmigo/authorization/request/application/api/AccessibleScopes.java) decides these requests with the same rules as real ones, from Statements that are read once for all Organizations.

## Giving access

Being allowed to change a Role, Group or User is not enough to give access with it.

1. The operation locks the row of the scope in `access_scopes`, so that no other change of its access rules can come between the comparison and the change. For an Organization it takes the shared lock on its row, and for a Project on the row of the Project and then of one active owner, and refuses, like missing permission, when the scope is read-only ([`AccessChangeGuard`](../../server/modules/authorization/src/main/java/io/taskmigo/authorization/delegation/application/api/AccessChangeGuard.java)). The request was accepted before the transaction began, so only this second check closes the gap to a concurrent archiving. Every operation of the API that gives or changes access goes through this lock, always in the order scope, Organization or Project with its owner, User. Provisioning, migration and deleting a User do not.
2. It reads what the changed Role, Group or User has before and after the change, through every inherited path.
3. [`AccessDelegation`](../../server/modules/authorization/src/main/java/io/taskmigo/authorization/delegation/AccessDelegation.java) decides in the same transaction. A refusal undoes the change.

The condition of a Delegation Statement may ask for Roles too. That answer is read outside the transaction of the change, so it shows the Roles before the change. It needs a second database connection while the access scope is locked: many changes at once in one scope can use up the connections, and a change that gets none is refused. Installed Delegation Statements do not ask for Roles.

An operation receives `AccessDelegation` as a parameter, so a new way of giving access has to say who decides. The default of an authorization context refuses everything that gives access. Provisioning and migration do not use these operations; they are trusted.

The comparison never gives the benefit of the doubt, because a caller could use every gap to give more than allowed:

- **Kept operations are compared as address patterns**, not by examples. A pattern that can match the address counts, whatever its condition says. A Deny only counts as protection when it has no condition and covers every method and address of the operation.
- **What somebody could do before is no excuse.** They may have had only one method, or a condition that is never met.
- **A removed Deny always counts for a Role or Group in use.** Its holders may have the Allow from elsewhere. Only for a User, or for a Role or Group that nobody has, is everything known.
- **A condition may ask for Roles.** When a Role comes or goes, a Statement whose condition may mean it counts as switched. The compiled condition tells which Roles it looks for; one that does anything else with the list of Roles may mean every Role. For a Role or Group in use, every such Statement of the scope counts, because a holder may have it. For one that nobody has, only conditions about the Roles of a Role or Group count, because they can name it by its identity. A Deny that the changed Role or Group has itself keeps nobody else away.
- **A User is compared in every scope**, because a Deny of the Instance can keep access away in an Organization.
- **The work for one change is limited** by [`StatementTargetPaths`](../../server/modules/authorization/src/main/java/io/taskmigo/authorization/statement/StatementTargetPaths.java). When it is used up, the change counts as giving the most.

## Setting up

[`AccessScopeProvisioningService`](../../server/modules/identity/src/main/java/io/taskmigo/identity/provisioning/application/api/AccessScopeProvisioningService.java) registers a scope, creates its managed Role and Statements, and gives that Role to the named Users. Creating an Organization calls it in the same transaction through the port [`OrganizationAccessSetup`](../../server/modules/organization/src/main/java/io/taskmigo/organization/application/api/OrganizationAccessSetup.java), so the Organization module knows nothing of Roles. Creating a Project does the same through [`ProjectAccessSetup`](../../server/modules/organization/src/main/java/io/taskmigo/organization/application/api/ProjectAccessSetup.java). Every migration restores the managed Role and Statements of all scopes and changes no grant.

## Not covered yet

Projects have access scopes, a lifecycle, members and work, but no pages for their Groups, Roles and access rules ([#703](https://github.com/taskmigo/taskmigo/issues/703)). An Organization adds a person from the list of Users of the Instance, or by their exact username for a manager who may not list them ([USER-FR-0012](../product/people.md#user-fr-0012--find-a-person-by-username)). Nothing invites somebody without an account.
