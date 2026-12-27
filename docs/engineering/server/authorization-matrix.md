---
type: Architecture
title: "API authorization matrix"
description: "Versioned API scopes, installed Statement targets and policy conditions."
tags:
  - authorization
  - api
---

# API authorization matrix

This technical companion to the [Product ACL permission matrix](../../product/access.md#acl-permission-matrix) describes current enforcement, not new business requirements. The managed declarations, security configuration, controllers and tests own the implementation. A route's availability does not imply a workspace action or blanket permission. Review this reference when a route or managed Statement changes.

## Installed Statements

The [managed Statement declarations](../../../server/apps/migration/src/main/resources/migration/reconciliation/identity-access/statements.yaml) and [Role assignments](../../../server/apps/migration/src/main/resources/migration/reconciliation/identity-access/roles.yaml) are the source of truth. Basic User has no direct Statements. The table records the exact target and condition, not a paraphrase of the stored description or a final effective decision.

| Statement code                   | Scope / effect  | Method   | Complete path pattern | Policy                        | System Operator | Administrator |
| -------------------------------- | --------------- | -------- | --------------------- | ----------------------------- | --------------- | ------------- |
| `system_operator_request_all`    | request / allow | `*`      | `/api/v0/.*`          | `return true;`                | Assigned        | —             |
| `system_operator_object_all`     | object / allow  | `GET`    | `/api/v0/.*`          | `true`                        | Assigned        | —             |
| `administrator_request_all`      | request / allow | `*`      | `/api/v0/.*`          | `return true;`                | —               | Assigned      |
| `administrator_object_all`       | object / allow  | `GET`    | `/api/v0/.*`          | `true`                        | —               | Assigned      |
| `administrator_hide_system_user` | object / deny   | `*`      | `/api/v0/users`       | `object.username == "system"` | —               | Assigned      |
| `user_list_hide_self`            | object / deny   | `GET`    | `/api/v0/users`       | `object.id == principal.id`   | Assigned        | Assigned      |
| `user_delete_object_allow`       | object / allow  | `DELETE` | `/api/v0/users/.*`    | `true`                        | Assigned        | Assigned      |
| `user_delete_deny_retained`      | object / deny   | `DELETE` | `/api/v0/users/.*`    | `object.status == "RETAINED"` | Assigned        | Assigned      |
| `user_delete_deny_system`        | object / deny   | `DELETE` | `/api/v0/users/.*`    | `object.username == "system"` | Assigned        | Assigned      |
| `user_delete_deny_self`          | object / deny   | `DELETE` | `/api/v0/users/.*`    | `object.id == principal.id`   | Assigned        | Assigned      |
| `ticket_update_object_allow`     | object / allow  | `PATCH`  | `/api/v0/tickets/.*`  | `true`                        | Assigned        | Assigned      |

The all-methods wildcard is distinct from GET. Path matching uses the complete request path without query parameters. In particular, the Administrator system-hide and shared self-hide rules target the exact People collection, not User deletion, audit or any unrelated resource. The delete pattern and update pattern explicitly target descendants; general GET Object grants do not satisfy a PATCH or DELETE Object check. Request and Object permissions are evaluated independently. See [integration contracts](../../architecture/integration-contracts.md).

## Operation boundaries

Paths below use the common `/api/v0` prefix, omitted from each row for readability. Path variables describe mapped routes, not Statement pattern syntax.

- R: Request authorization at the security boundary.
- R + O: Request authorization followed by the applicable controller Object authorization.
- S: active user-principal own-language exception; service principals follow R.
- R + list R: Request authorization for the assistance operation and an independent Request decision for the associated list.

The broad Request Statements match all listed methods and paths. The broad Object Statements match GET only and are relevant only where Object authorization is actually invoked. The explicit deletion and Ticket update Object rules apply to the corresponding mutations. No per-record Object decision is implied by a request-only mutation or read.

### User

Source: [UserController.java](../../../server/apps/web/src/main/java/io/taskmigo/web/api/v0/auth/user/UserController.java).

| Method | Path after /api/v0 | Checks | Description                                                                                  |
| ------ | ------------------ | ------ | -------------------------------------------------------------------------------------------- |
| GET    | `/users`           | R + O  | Find Users; installed self-hide and Administrator system-hide apply to this collection only. |
| POST   | `/users`           | R      | Register User with selected associations.                                                    |
| DELETE | `/users/{userId}`  | R + O  | Target deletion; installed allow excludes retained, system and self via deny rules.          |

### Group

Source: [GroupController.java](../../../server/apps/web/src/main/java/io/taskmigo/web/api/v0/auth/group/GroupController.java).

| Method | Path after /api/v0 | Checks | Description                                        |
| ------ | ------------------ | ------ | -------------------------------------------------- |
| GET    | `/groups`          | R + O  | List authorized Groups.                            |
| POST   | `/groups`          | R      | Create Group with selected Roles and child Groups. |

### Role

Source: [RoleController.java](../../../server/apps/web/src/main/java/io/taskmigo/web/api/v0/auth/authorization/RoleController.java).

| Method | Path after /api/v0           | Checks | Description                                                 |
| ------ | ---------------------------- | ------ | ----------------------------------------------------------- |
| GET    | `/roles`                     | R + O  | List authorized Roles.                                      |
| POST   | `/roles`                     | R      | Create Role with valid child Roles.                         |
| PATCH  | `/roles/{roleId}/statements` | R      | Replace direct Statements; no target-specific Object check. |

### Statement

Source: [StatementController.java](../../../server/apps/web/src/main/java/io/taskmigo/web/api/v0/auth/authorization/StatementController.java).

| Method | Path after /api/v0          | Checks | Description                                                         |
| ------ | --------------------------- | ------ | ------------------------------------------------------------------- |
| GET    | `/statements`               | R + O  | List authorized Statements.                                         |
| POST   | `/statements`               | R      | Create a Statement.                                                 |
| DELETE | `/statements/{statementId}` | R      | Delete Statement and associations; no target-specific Object check. |

### Ticket

Source: [TicketController.java](../../../server/apps/web/src/main/java/io/taskmigo/web/api/v0/ticket/TicketController.java).

| Method | Path after /api/v0    | Checks | Description                                                         |
| ------ | --------------------- | ------ | ------------------------------------------------------------------- |
| GET    | `/tickets`            | R + O  | Find authorized Tickets.                                            |
| GET    | `/tickets/{ticketId}` | R + O  | Read permitted Ticket and historic Template definitions.            |
| POST   | `/tickets`            | R      | Create Ticket.                                                      |
| PATCH  | `/tickets/{ticketId}` | R + O  | Update permitted Ticket; explicit installed Object Allow for PATCH. |

### Ticket Field

Source: [TicketFieldController.java](../../../server/apps/web/src/main/java/io/taskmigo/web/api/v0/ticket/TicketFieldController.java).

| Method | Path after /api/v0         | Checks | Description                                                 |
| ------ | -------------------------- | ------ | ----------------------------------------------------------- |
| GET    | `/ticket-fields`           | R      | List registered Field definitions.                          |
| GET    | `/ticket-fields/{fieldId}` | R      | Inspect a Field; no target-specific Object check.           |
| POST   | `/ticket-fields`           | R      | Register a Field.                                           |
| PATCH  | `/ticket-fields/{fieldId}` | R      | Rename or archive a Field; no target-specific Object check. |

### Ticket Type

Source: [TicketTypeController.java](../../../server/apps/web/src/main/java/io/taskmigo/web/api/v0/ticket/TicketTypeController.java).

| Method | Path after /api/v0                                           | Checks | Description                                                       |
| ------ | ------------------------------------------------------------ | ------ | ----------------------------------------------------------------- |
| GET    | `/ticket-types`                                              | R      | List Ticket Types.                                                |
| GET    | `/ticket-types/{ticketTypeId}`                               | R      | Inspect Type; no target-specific Object check.                    |
| POST   | `/ticket-types`                                              | R      | Create Type and initial Template.                                 |
| PATCH  | `/ticket-types/{ticketTypeId}`                               | R      | Update Type metadata/lifecycle; no target-specific Object check.  |
| GET    | `/ticket-types/{ticketTypeId}/templates`                     | R      | List Template history.                                            |
| GET    | `/ticket-types/{ticketTypeId}/templates/{templateVersionId}` | R      | Inspect a Template version.                                       |
| POST   | `/ticket-types/{ticketTypeId}/templates`                     | R      | Activate a new Template version; no target-specific Object check. |

### Configuration

Source: [ConfigurationController.java](../../../server/apps/web/src/main/java/io/taskmigo/web/api/v0/configuration/ConfigurationController.java).

| Method | Path after /api/v0 | Checks | Description                             |
| ------ | ------------------ | ------ | --------------------------------------- |
| GET    | `/configuration`   | R      | Read effective retention configuration. |
| PATCH  | `/configuration`   | R      | Update retention configuration.         |

### Audit

Source: [AuditController.java](../../../server/apps/web/src/main/java/io/taskmigo/web/api/v0/audit/AuditController.java).

| Method | Path after /api/v0         | Checks | Description                                                                                    |
| ------ | -------------------------- | ------ | ---------------------------------------------------------------------------------------------- |
| GET    | `/audit/{entityType}/logs` | R + O  | Requires always-true User Object predicate for this audit action; only supported User history. |

### User Language

Source: [UserLanguageController.java](../../../server/apps/web/src/main/java/io/taskmigo/web/api/v0/auth/user/UserLanguageController.java).

| Method | Path after /api/v0 | Checks | Description                     |
| ------ | ------------------ | ------ | ------------------------------- |
| GET    | `/me/language`     | S      | Read own language preference.   |
| PUT    | `/me/language`     | S      | Change own language preference. |

### Language

Source: [LanguageController.java](../../../server/apps/web/src/main/java/io/taskmigo/web/api/v0/language/LanguageController.java).

| Method | Path after /api/v0  | Checks     | Description                                               |
| ------ | ------------------- | ---------- | --------------------------------------------------------- |
| GET    | `/language/schema`  | R + list R | Discover fields for an authorized supported list context. |
| POST   | `/language/analyze` | R + list R | Analyze filter for an authorized supported list context.  |

Search assistance supports exactly the list contexts for Tickets, Users, Groups, Roles and Statements. It separately authorizes GET on the corresponding list route before resolving the supported query fields. It does not execute a resource list or apply a list Object predicate to the schema response.

## Combined grants and exceptions

- [JpaEffectiveStatementResolver.java](../../../server/modules/authorization/src/main/java/io/taskmigo/authorization/request/persistence/JpaEffectiveStatementResolver.java) resolves distinct Statement identities from the User and effective Group subjects, including reachable Role Statements; [IdentityEffectiveSubjectResolver.java](../../../server/modules/identity/src/main/java/io/taskmigo/identity/integration/accesscontrol/IdentityEffectiveSubjectResolver.java) expands assigned Groups through child Groups.
- [RequestAuthorizationDecider.java](../../../server/modules/authorization/src/main/java/io/taskmigo/authorization/request/domain/RequestAuthorizationDecider.java) rejects matching Deny or evaluation errors and requires a matching Allow. [ObjectAuthorizationPredicateComposer.java](../../../server/modules/authorization/src/main/java/io/taskmigo/authorization/object/domain/ObjectAuthorizationPredicateComposer.java) combines the union of Allows with the complement of the union of Denies.
- [RequestAuthorizationManager.java](../../../server/apps/web/src/main/java/io/taskmigo/web/security/RequestAuthorizationManager.java) requires a valid User or linked service identity and ACTIVE persisted User. For a user principal at the exact own-language path, it returns access before evaluating Statements. This exception is not a Role grant.
- [AuditController.java](../../../server/apps/web/src/main/java/io/taskmigo/web/api/v0/audit/AuditController.java) requires an always-true User Object predicate for the audit operation itself; the default list-only exclusions are irrelevant to that target.
- [Product decision questions](https://github.com/taskmigo/taskmigo/issues/572) record whether targeted management operations need additional Object checks, whether language self-service should be unconditional and the scope of the installed self-deletion Deny. This reference does not change those rules.

## Verification references

Existing regression coverage includes [AuthorizationApiIntegrationTest.java](../../../server/apps/web/src/test/java/io/taskmigo/web/api/v0/auth/authorization/AuthorizationApiIntegrationTest.java) (deny precedence, filtered visibility, invalid policies), [UserApiIntegrationTest.java](../../../server/apps/web/src/test/java/io/taskmigo/web/api/v0/auth/user/UserApiIntegrationTest.java) (mixed grants, protected and retained deletion), [TicketApiIntegrationTest.java](../../../server/apps/web/src/test/java/io/taskmigo/web/api/v0/ticket/TicketApiIntegrationTest.java) (management denial and search analysis), and [RequestAuthorizationManagerTest.java](../../../server/apps/web/src/test/java/io/taskmigo/web/security/RequestAuthorizationManagerTest.java) (own-language exception and active identity). Use these with the [Product acceptance criteria](../../product/access.md#acceptance-criteria). A documentation update does not alter or execute these tests.
