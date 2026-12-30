---
type: Architecture
title: "Integration contracts"
description: "Shared API, query, policy and authentication integration guarantees."
tags:
  - api
  - security
  - architecture
---

# Integration contracts

This is a cross-cutting architecture reference for transport, query, authorization and identity boundaries, not a feature contract catalog. Product behavior belongs to the [product documents](../index.md#product-specification). This engineering reference retains integration guarantees that cannot be recovered from a DTO or generated schema alone. The checked-in [OpenAPI snapshot](../../server/apps/web/src/main/resources/static/api/docs/openapi.yaml) owns actual HTTP routes, request/response shapes, status declarations and static operation metadata. Controllers, owner services and contract tests are the implementation evidence; do not infer product approval from generated artifacts. Historical integration labels below retain their original technical trace references; the [one-time product requirement ID mapping](https://github.com/taskmigo/taskmigo/pull/501#issuecomment-7670548730) resolves matching historical product identifiers.

## Architecture

```mermaid
flowchart TB
    caller["API consumer"] --> http["HTTP adapter"]
    http --> authentication["Authentication"]
    authentication --> requestPolicy["Request authorization"]
    requestPolicy --> operation["Resource operation"]
    operation --> schema["Operation query schema"]
    operation --> objectPolicy["Object authorization"]
    schema --> selection["Resource-owned selection"]
    objectPolicy --> selection
    selection --> response["HTTP response boundary"]
```

This is the logical flow for protected, queryable resource operations. Arrows represent interaction, not package dependencies or a universal controller call sequence. Non-query operations need not perform filtering or pagination.

| Owner             | Responsibility                                               |
| ----------------- | ------------------------------------------------------------ |
| HTTP adapter      | Versioned transport, response envelope and error translation |
| Authentication    | Verified caller identity and session/protocol trust          |
| Authorization     | Request decisions and operation-scoped object predicates     |
| Query             | Typed filtering and sorting under operation schemas          |
| Resource owner    | Trusted binding, data selection and mutation semantics       |
| Generated OpenAPI | Implemented wire shapes and static operation metadata        |

## Boundaries

### API envelope and error semantics

API-IF-001–006, API-FR-001–005, API-DATA-001–002, API-QUAL-001–002, API-CON-001–003, API-VER-001–003.

The v0 envelope distinguishes success, actual HTTP status, machine message code/text, nullable error, metadata and endpoint-specific nullable data. Failure has success false, null data and an error; success has null error. Execution metadata records start instant and nonnegative elapsed milliseconds where the response renderer supplies it. Offset metadata includes current page, page size, authorized total items and total pages; the internal cursor representation does not imply a public cursor operation. Successful read/update is 200; creation is 201 with Location and the endpoint's specified representation.

| Condition                             | HTTP | Message code            | Error code        |
| ------------------------------------- | ---- | ----------------------- | ----------------- |
| Body field validation                 | 422  | validation.failed       | VALIDATION_ERROR  |
| Malformed body                        | 400  | request.malformed       | MALFORMED_REQUEST |
| Invalid filter                        | 400  | query.filter.invalid    | INVALID_FILTER    |
| Invalid sort                          | 400  | query.sort.invalid      | INVALID_SORT      |
| Address or method not accepted        | 400  | security.bad-request    | BAD_REQUEST       |
| Forbidden                             | 403  | security.forbidden      | FORBIDDEN         |
| Recognized not found                  | 404  | resource.not-found      | NOT_FOUND         |
| Recognized invalid Ticket/EAV request | 400  | request.invalid         | INVALID_REQUEST   |
| Recognized Ticket lifecycle conflict  | 409  | resource.state.conflict | STATE_CONFLICT    |
| Unexpected error                      | 500  | internal.error          | INTERNAL_ERROR    |

Work routes take the query parameter organizationId, which selects the owner of the work. An unknown selection gives 404, and a change in an archived Organization gives 409 with the message code domain.conflict. See [Addressing an Organization](organization-project-ownership.md#addressing-an-organization).

Every response, including a failure outside the envelope, carries the server-generated UUID of the request in `X-Request-Id`; the server ignores a value sent by the caller. The [ACL log](acl-log.md) uses the same identifier.

Typed domain failures map INVALID_INPUT, NOT_FOUND, CONFLICT, UNPROCESSABLE to 400, 404, 409, 422 respectively; they do not imply one universal machine code. The registry uses DOMAIN_BAD_REQUEST, DOMAIN_NOT_FOUND and DOMAIN_CONFLICT for its domain categories. Field validation may contain formErrors keyed by field. Missing/invalid authentication uses 401 with the configured versioned renderer, not an invented universal error code. Do not leak stack traces or turn invalid input into successful unrestricted retrieval. Verify actual status and both codes, not message text. Audit supports the user entity type only and requires unrestricted User object visibility.

Resource-specific schemas and allowlists belong to the generated snapshot and resource-owned source. Do not infer general mutation routes from an internal use case. Preserve resource-specific semantics against their authoritative contracts:

| Consumer               | Technical source and verification owner                                                                                                                                                                                                                                                                                                         |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tickets and registry   | [Tickets specification](../product/tickets.md), [Ticket API integration](../../server/apps/web/src/test/java/io/taskmigo/web/api/v0/ticket/TicketApiIntegrationTest.java), [Ticket module](../../server/modules/ticket/src/main/java/io/taskmigo/ticket)                                                                                        |
| Ticket Type appearance | [Canonical OKLCH](../../server/modules/ticket/src/main/java/io/taskmigo/ticket/type/domain/OklchColor.java), [stable icons](../../server/modules/ticket/src/main/java/io/taskmigo/ticket/type/domain/TicketTypeIcon.java), [color tests](../../server/modules/ticket/src/test/java/io/taskmigo/ticket/type/application/OklchColorUnitTest.java) |
| User and configuration | [People specification](../product/people.md), [User API integration](../../server/apps/web/src/test/java/io/taskmigo/web/api/v0/auth/user/UserApiIntegrationTest.java), [configuration API integration](../../server/apps/web/src/test/java/io/taskmigo/web/api/v0/configuration/ConfigurationApiIntegrationTest.java)                          |

Stale-version conflicts, immutable resource identities, null versus omitted values, historical typing, atomic activation and appearance validation are resource-specific contract invariants; verify the owner rather than generalizing them into a universal mutation policy. No compatibility adapter exists for pre-registry contracts; legacy-data preservation needs an approved upgrade plan.

### Authorization ownership

Access decisions belong to Statements and their enforcement machinery, not to the feature consuming the decision. [Access control](../product/access.md) defines the business semantics; [Access scopes](access-scopes.md) defines selection, applicability, effective grants and delegation; [UI authorization](ui-authorization.md) defines protected UI resources. Request Statements decide whether an operation may be called, Object Statements decide which records may be reached, Delegation Statements decide which access may be given, and UI Statements decide which protected interface elements are shown. A UI decision never authorizes an API.

Feature code must consume those decisions or authorized results. Do not grant, deny, hide, expose, filter or preselect resources on the basis of a hard-coded username, User ID, Role or Group code, membership, or other special identity when the decision belongs to ACL. Moving the value to a constant, helper, SDK or client query does not make a parallel policy valid. Compose user-requested filters and resource invariants with the trusted Object predicate before selection and totals; never substitute a client-side filter for it. For a missing or incorrect permission, investigate the Statement definition, grant, scope, target and enforcement first rather than compensating in the feature. A related operation's Allow does not prove permission for this operation.

Distinguish authorization (what this actor may do under effective Statements) from a documented domain invariant (what is valid regardless of who acts). Reserved username validation, bootstrap of the installed identity, and the protection of the System User from deletion are examples of the latter (see [People](../product/people.md)). Domain invariants remain enforced by the owning server domain/service even when ACL allows the operation. A UI may consume authoritative eligibility or validation results to guide the user, but must not encode a reserved identity or recreate permission logic to guess eligibility. If the existing contract cannot express the needed decision, surface the gap and resolve it with the owner rather than adding a shortcut. An existing Product Specification may expressly define a resource/actor relationship as part of a server-owned enforcement contract, rather than an installed grant. For example, [comment changes](../product/access.md#installed-access-defaults) distinguish a comment's actual author from other actors, who need an Object Allow. Trace that exact operation through its required Statements and trusted relationship checks; do not remove the relationship rule or generalize it into a privileged identity exception. If the specified relationship and ACL semantics conflict, report the conflict for resolution, not an invented bypass. Do not add new parallel access rules under the guise of domain logic.

Bootstrap and managed Statement definitions may identify installed resources by their canonical identity as required by the [migration lifecycle](migration-lifecycle.md); that is not a runtime privilege bypass.

Start a policy investigation with the actual [Instance Statements](../../server/apps/migration/src/main/resources/migration/reconciliation/identity-access/statements.yaml), [Roles](../../server/apps/migration/src/main/resources/migration/reconciliation/identity-access/roles.yaml), [Groups](../../server/apps/migration/src/main/resources/migration/reconciliation/identity-access/groups.yaml), [Users](../../server/apps/migration/src/main/resources/migration/reconciliation/identity-access/users.yaml) and [scope administrator template](../../server/modules/authorization/src/main/java/io/taskmigo/authorization/provisioning/application/service/ScopeAdministratorTemplate.java). The [ACL matrix](../user-guide/access-matrix.md) is a navigation aid, not the policy source or a guarantee about an installation. Runtime grants and custom Statements may differ from the installed defaults. Use the [authorization analysis standard](../engineering/standards/authorization-analysis.md) to trace the affected decision before implementation and during independent review.

### Query and policy boundary

[Search](../product/search.md) and [Access](../product/access.md) own business semantics. Query and Authorization consume the [embedded language](../../server/modules/internal/language/README.md) through their own restricted profiles. Operation Query Schemas own the logical paths, types, nullability, permitted operators, sortable flags and stable source identity; never infer allowlists from response properties or private persistence fields.

- Query (SCHEMA-001–004, PRED-001–002, FILTER-001–003, SPRING-001, PERSIST-001–003, SORT-001–003, QRY-001–005, DATA-001–004, TECH-001–007): One registered operation schema; filterBy absent/null/blank is true. Accept Boolean constants, AND/OR, field-to-literal comparisons on the object root and contains on allowed strings. Reject field-to-field, reversed comparison, arbitrary calls, unsupported unary forms, general membership/quantifiers/arithmetic, invalid types and operators. Only nullable paths admit null equality/inequality. sortBy is repeated in priority order, no prefix for ascending, minus for descending; plus, empty, duplicate or unsupported paths fail. Resource mappings perform typed validation and execution before pagination. Bind opaque immutable predicates/sorts only with their exact operation and server-owned runtime context. No raw SQL, arbitrary ORM paths or in-memory unrestricted fallback. Static OpenAPI x-filter-by/x-sort-by is generated from registered static metadata, not dynamic availability.
- Authorization (INPUT-001–003, RES-001–003, SNAPSHOT-001–004, POLICY-001–005, OBJ-002–005, TECH-001–006, QUAL-001–002, PERF-001–002): Request and Delegation use PROGRAM and Object uses EXPRESSION with the actual scope-specific features. The only principal roots are id/username; request roots are method/path/pathVariables, where pathVariables holds the variables of the matched route. Only Request conditions also read `request.body.<name>`, a list of texts or ids that the JSON body sends (null when left out). The names come from the request types of the operations that the target covers: only a list that all of them accept can be named, so none when one of them takes no body or when the target covers no known operation. Targets and operations are compared as address patterns, not by examples. Operations that Statements do not govern do not count. Any other name is a compile error, and a stored Statement that has one refuses the requests it covers. Request, Delegation and UI conditions call `rolesOfUsers`, `rolesOfGroups` and `rolesOfRoles`, which take a list of ids and return the codes of their effective Roles in the access scope that owns the Statement. Only Delegation conditions read `change.roles` and `change.statements`, the codes that a change gives, and the Booleans `change.reachesOtherScopes` and `change.expandsDelegation`, and call `confersAccessTo(method, path)`. It takes a method or `*` and the path of an operation, where a name in braces stands for any single name, and tells whether the change may give a part of that operation in the access scope of the change. It does not check that the operation exists, so a misspelled name refuses nothing by itself. See [Access scopes](access-scopes.md). A body that is unreadable, ambiguous or over 1 MiB, an invalid id, an unknown id and a failed lookup are evaluation errors. A Group or Role is known when it belongs to the access scope that owns the Statement or to that of the request; only Roles of the first are in the answer. A User who was deleted but is still retained has no Roles. Each list and answer is read once per request and kept for the ACL log; only a failed answer is asked for again when the log explains it. Object paths are operation-allowlisted only for Object. Do not expose host state, headers, cookies or private data. Targets match exact method or wildcard, and the complete path excluding query; bounded RE2/J-compatible printable ASCII regex, at most 2000 characters, nesting at most 32, no unsupported extensions or counted repetition. Structural creation stores nonblank source, not universal compile-at-write success. Per-operation immutable effective rules and inputs are read from authoritative persistence in read-only REQUIRES_NEW/REPEATABLE_READ; compile matching rules for that operation, then reuse the same snapshot for Object Authorization. Do not rely on a global compiled cache or persisted revision. Known principal/request values specialize typed residual object expressions; mismatched contexts and errors deny. Resource owners bind trusted predicates before selecting rows, targets, counts or pages. No implicit privileged bypass or independent Authorization Log.
- Ticket registry reconciliation (TKT-QUAL-001–006, TKT-CON-001/005/008, TKT-DATA-004/006): The approved shared Field Registry replaces the old template-compatibility rule in legacy Query CONTEXT-001/DATA-004. Registry snapshot includes archived definitions, independent of Type and Ticket rows; same snapshot serves filter/authorization/sort. Preserve historical value typing and template pinning. Type list loads current schemas in batch, with schema query count not increasing per Type. EAV is internal; do not expose generic EAV models. Preserve database-side selection and test query counts, concurrent activation and stable identity. No new static OpenAPI fields are inferred from registered runtime keys.

The generic language contract does not enlarge consumer profiles. Legacy generic requirement IDs are scoped by former module; business outcomes have their own product owners. Verify actual operation allowlists, rejected expressions, nulls-last, schema identity, authorization before pagination and generated contract parity.

### Authentication integration

AUTHN-API-001–008, AUTHN-FR-002–005/009–010/012, AUTHN-DATA-001–005, AUTHN-CON-005–007, AUTHN-QUAL-003–005 and AUTHN-VER-001–008.

OAuth/OIDC protocol endpoints follow configured discovery metadata, not invented proprietary routes. Browser client uses authorization code and refresh, client_secret_basic, PKCE, openid/profile, configured redirect/logout allowlists, five-minute access token, eight-hour refresh, no refresh reuse (one rotation per token across Web instances; see [session renewal](session-renewal.md)) and no consent by default. Browser provisioning can be disabled; omit the managed client, do not infer alternate login. Protected versioned operations authenticate JWT then check the current ACTIVE linked User and Request Authorization. User claims are principal_type=user, user_id, principal_username and credential_revision; client credentials identify principal_type=service and client subject, with linked System User claims only when eligible. Unknown type, malformed/missing identity, inactive user or denied policy fail closed. Normal interactive sessions and grants must match the persisted User credential revision and have no pending password change; authentication writes check both under the existing User row lock. Existing credentials start at revision zero. A missing revision on an older token is accepted only for revision zero. Client-credentials grants keep their existing linked System User eligibility checks.

RSA signing uses RS256 and configured key ID; absent key fails startup when development generation is disabled. Explicit development autocreation produces a 3072-bit key, saves private PEM with owner-restricted permissions where supported, preserves existing keys. Never expose raw secrets or signing material. OAuth clients, grants, consents and session identity are persisted; see the [session runbook](../runbooks/http-sessions.md) for the actual session boundary, timeout and deletion race guards. Managed reconciliation uses declarations and secret placeholders; do not adopt unmanaged clients or re-encode unchanged matching secrets. The [migration lifecycle](migration-lifecycle.md) defines current installation-state ownership, ordering, serializable transaction, retries and first-install boundary; the former protected-system-user creation heuristic is superseded by installation_state. Preserve all-or-nothing installation, bounded transient retry (at most three attempts), independent example option, managed identity stability and post-deletion access denial. Verify protocol behavior against real metadata, redirect/PKCE checks, signing persistence, session/consent races and actual installed grants.

## Runtime behavior

For protected requests, authenticate the caller and resolve an operation-specific Request Authorization decision. Object Authorization consumes the same immutable snapshot; resource-owned query mapping binds trusted predicates and sort specifications before selection, counts and pagination. Invalid contexts and evaluation errors deny rather than fall back to unrestricted access. HTTP adapters translate failures at the transport boundary.

## Design decisions

| Choice                                  | Architectural consequence                                                                 |
| --------------------------------------- | ----------------------------------------------------------------------------------------- |
| Operation-owned query schemas           | Wire response fields and persistence paths do not implicitly become queryable             |
| Shared operation authorization snapshot | Request and Object decisions use the same resolved inputs without a global compiled cache |
| Resource-owned selection                | Authorization and filtering are applied before counts and pagination                      |
| Generated static OpenAPI metadata       | Runtime resource availability is not inferred as a static wire contract                   |

## Evidence and verification

The [server architecture](../../server/ARCHITECTURE.md), [repository navigation](repository-navigation.md), [OpenAPI CI guide](../runbooks/ci/openapi.md) and owning module tests govern how these contracts are implemented and verified. Source anchors: [response envelope](../../server/apps/web/src/main/java/io/taskmigo/web/api/v0/support/response/ApiResponse.java), [error translation](../../server/apps/web/src/main/java/io/taskmigo/web/api/v0/support/response/ApiV0ExceptionHandler.java), [query compilation](../../server/apps/web/src/main/java/io/taskmigo/web/api/support/query/ListQueryOptionsCompiler.java), [request authorization](../../server/modules/authorization/src/main/java/io/taskmigo/authorization/request/application/service/RequestAuthorizationService.java) and [effective statement resolution](../../server/modules/authorization/src/main/java/io/taskmigo/authorization/request/persistence/JpaEffectiveStatementResolver.java). Verify with [query contract tests](../../server/apps/web/src/test/java/io/taskmigo/web/api/support/query/ListQueryMultiSortContractUnitTest.java), [authorization boundary tests](../../server/apps/web/src/test/java/io/taskmigo/web/security/objectauthorization/ObjectAuthorizationRouteIntegrationTest.java) and [OAuth integration tests](../../server/apps/web/src/test/java/io/taskmigo/web/oauth/InteractiveAuthenticationIntegrationTest.java).

No technical requirement in this file overrides an approved business rule. Record code/contract drift and resolve with the maintainer; do not silently promote observed code into normative product behavior.
