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

Product behavior belongs to the [product documents](../index.md#product-specification). This engineering reference retains integration guarantees that cannot be recovered from a DTO or generated schema alone. The checked-in [OpenAPI snapshot](../../server/apps/web/src/main/resources/static/api/docs/openapi.yaml) owns actual HTTP routes, request/response shapes, status declarations and static operation metadata. Controllers, owner services and contract tests are the implementation evidence; do not infer product approval from generated artifacts.

## API envelope and error semantics

API-IF-001–006, API-FR-001–005, API-DATA-001–002, API-QUAL-001–002, API-CON-001–003, API-VER-001–003.

The v0 envelope distinguishes success, actual HTTP status, machine message code/text, nullable error, metadata and endpoint-specific nullable data. Failure has success false, null data and an error; success has null error. Execution metadata records start instant and nonnegative elapsed milliseconds where the response renderer supplies it. Offset metadata includes current page, page size, authorized total items and total pages; the internal cursor representation does not imply a public cursor operation. Successful read/update is 200; creation is 201 with Location and the endpoint's specified representation.

| Condition                             | HTTP | Message code            | Error code        |
| ------------------------------------- | ---- | ----------------------- | ----------------- |
| Body field validation                 | 422  | validation.failed       | VALIDATION_ERROR  |
| Malformed body                        | 400  | request.malformed       | MALFORMED_REQUEST |
| Invalid filter                        | 400  | query.filter.invalid    | INVALID_FILTER    |
| Invalid sort                          | 400  | query.sort.invalid      | INVALID_SORT      |
| Forbidden                             | 403  | security.forbidden      | FORBIDDEN         |
| Recognized not found                  | 404  | resource.not-found      | NOT_FOUND         |
| Recognized invalid Ticket/EAV request | 400  | request.invalid         | INVALID_REQUEST   |
| Recognized Ticket lifecycle conflict  | 409  | resource.state.conflict | STATE_CONFLICT    |
| Unexpected error                      | 500  | internal.error          | INTERNAL_ERROR    |

Typed domain failures map INVALID_INPUT, NOT_FOUND, CONFLICT, UNPROCESSABLE to 400, 404, 409, 422 respectively; they do not imply one universal machine code. The registry uses DOMAIN_BAD_REQUEST, DOMAIN_NOT_FOUND and DOMAIN_CONFLICT for its domain categories. Field validation may contain formErrors keyed by field. Missing/invalid authentication uses 401 with the configured versioned renderer, not an invented universal error code. Do not leak stack traces or turn invalid input into successful unrestricted retrieval. Verify actual status and both codes, not message text. Audit supports the user entity type only and requires unrestricted User object visibility.

Resource-specific schemas and allowlists are in the generated snapshot, not duplicated here. For Ticket creation, supplied expectedTemplateVersionId protects stale forms; null custom-field entries are ignored before creation validation. A Ticket update omits unchanged fields, clears optional values with null and returns the updated projection. Detail includes its pinned Template. Type creation takes a complete fields array (including empty), returns the Type/currentTemplate; template activation takes expectedTemplateVersionId and complete field references, not inline key/type definitions. Field archive is terminal. Omitted/null label overrides resolve the registered label at activation; omitted required is false, omitted constraints empty. Type/Field/history lists are nonpaginated; registry list is ordered by key and history by ascending version. Ticket ID is filterable but not sortable. These semantics derive from [Tickets](../product/tickets.md); API tests should cover stale conflict, duplicate registration, invalid constraints, immutable identities, historical read/update and atomic activation. There is no compatibility adapter for pre-registry contracts; any legacy-data preservation needs a separately approved upgrade plan.

Type appearance wire contract (TKT-API-012): color is opaque canonical OKLCH, lowercase function, single ASCII spaces, unitless bounded decimals with up to six fractional digits, lightness 0–1, chroma 0–0.4, hue 0 inclusive to 360 exclusive. No sign, leading zero on nonzero integer, exponent, alpha, percentages or arbitrary CSS; normalize insignificant trailing zeros. Default color is oklch(0.55 0 0). Icon values are stable case-sensitive identifiers TICKET, BUG, CHECK_SQUARE, BOOK_OPEN, FILE_TEXT, FLAG, LIGHTBULB, WRENCH, SHIELD. Omitted/null create appearance uses defaults, omitted/null update retains values, explicit defaults reset; invalid appearance fails validation atomically. No Ticket filtering/sorting by appearance.

User direct-Statement replacement treats missing/null statementIds as empty, without altering Role/Group assignments. Configuration missing retention, missing user or null user preserves value; unknown properties fail. Retention accepts whole-day ISO durations including PT24H and outputs canonical `P<n>D`. See [People](../product/people.md). Do not infer general mutation routes from an internal use case.

## Query and policy boundary

[Search](../product/search.md) and [Access](../product/access.md) own business semantics. Query and Authorization consume the [embedded language](../../server/modules/internal/language/README.md) through their own restricted profiles. Operation Query Schemas own the logical paths, types, nullability, permitted operators, sortable flags and stable source identity; never infer allowlists from response properties or private persistence fields.

- Query (SCHEMA-001–004, PRED-001–002, FILTER-001–003, SPRING-001, PERSIST-001–003, SORT-001–003, QRY-001–005, DATA-001–004, TECH-001–007): One registered operation schema; filterBy absent/null/blank is true. Accept Boolean constants, AND/OR, field-to-literal comparisons on the object root and contains on allowed strings. Reject field-to-field, reversed comparison, arbitrary calls, unsupported unary forms, general membership/quantifiers/arithmetic, invalid types and operators. Only nullable paths admit null equality/inequality. sortBy is repeated in priority order, no prefix for ascending, minus for descending; plus, empty, duplicate or unsupported paths fail. Resource mappings perform typed validation and execution before pagination. Bind opaque immutable predicates/sorts only with their exact operation and server-owned runtime context. No raw SQL, arbitrary ORM paths or in-memory unrestricted fallback. Static OpenAPI x-filter-by/x-sort-by is generated from registered static metadata, not dynamic availability.
- Authorization (INPUT-001–003, RES-001–003, SNAPSHOT-001–004, POLICY-001–005, OBJ-002–005, TECH-001–006, QUAL-001–002, PERF-001–002): Request uses PROGRAM and Object uses EXPRESSION with the actual scope-specific features. The only principal roots are id/username; request roots are method/path/pathVariables; object paths are operation-allowlisted only for Object. Do not expose host state, headers, cookies or private data. Targets match exact method or wildcard, and the complete path excluding query; bounded RE2/J-compatible printable ASCII regex, at most 2000 characters, nesting at most 32, no unsupported extensions or counted repetition. Structural creation stores nonblank source, not universal compile-at-write success. Per-operation immutable effective rules and inputs are read from authoritative persistence in read-only REQUIRES_NEW/REPEATABLE_READ; compile matching rules for that operation, then reuse the same snapshot for Object Authorization. Do not rely on a global compiled cache or persisted revision. Known principal/request values specialize typed residual object expressions; mismatched contexts and errors deny. Resource owners bind trusted predicates before selecting rows, targets, counts or pages. No implicit privileged bypass or independent Authorization Log.
- Ticket registry reconciliation (TKT-QUAL-001–006, TKT-CON-001/005/008, TKT-DATA-004/006): The approved shared Field Registry replaces the old template-compatibility rule in legacy Query CONTEXT-001/DATA-004. Registry snapshot includes archived definitions, independent of Type and Ticket rows; same snapshot serves filter/authorization/sort. Preserve historical value typing and template pinning. Type list loads current schemas in batch, with schema query count not increasing per Type. EAV is internal; do not expose generic EAV models. Preserve database-side selection and test query counts, concurrent activation and stable identity. No new static OpenAPI fields are inferred from registered runtime keys.

The generic language contract does not enlarge consumer profiles. Legacy generic requirement IDs are scoped by former module; business outcomes have their own product owners. Verify actual operation allowlists, rejected expressions, nulls-last, schema identity, authorization before pagination and generated contract parity.

## Authentication integration

AUTHN-API-001–008, AUTHN-FR-002–005/009–010/012, AUTHN-DATA-001–005, AUTHN-CON-005–007, AUTHN-QUAL-003–005 and AUTHN-VER-001–008.

OAuth/OIDC protocol endpoints follow configured discovery metadata, not invented proprietary routes. Browser client uses authorization code and refresh, client_secret_basic, PKCE, openid/profile, configured redirect/logout allowlists, five-minute access token, eight-hour refresh, no refresh reuse and no consent by default. Browser provisioning can be disabled; omit the managed client, do not infer alternate login. Protected versioned operations authenticate JWT then check the current ACTIVE linked User and Request Authorization. User claims are principal_type=user, user_id and principal_username; client credentials identify principal_type=service and client subject, with linked System User claims only when eligible. Unknown type, malformed/missing identity, inactive user or denied policy fail closed.

RSA signing uses RS256 and configured key ID; absent key fails startup when development generation is disabled. Explicit development autocreation produces a 3072-bit key, saves private PEM with owner-restricted permissions where supported, preserves existing keys. Never expose raw secrets or signing material. OAuth clients, grants, consents and session identity are persisted; see the [session runbook](../runbooks/http-sessions.md) for the actual session boundary, timeout and deletion race guards. Managed reconciliation uses declarations and secret placeholders; do not adopt unmanaged clients or re-encode unchanged matching secrets. The [migration lifecycle](migration-lifecycle.md) defines current installation-state ownership, ordering, serializable transaction, retries and first-install boundary; the former protected-system-user creation heuristic is superseded by installation_state. Preserve all-or-nothing installation, bounded transient retry (at most three attempts), independent example option, managed identity stability and post-deletion access denial. Verify protocol behavior against real metadata, redirect/PKCE checks, signing persistence, session/consent races and actual installed grants.

## Evidence and verification

The [server architecture](../../server/ARCHITECTURE.md), [repository navigation](repository-navigation.md), [OpenAPI CI guide](../runbooks/ci/openapi.md) and owning module tests govern how these contracts are implemented and verified. No technical requirement in this file overrides an approved business rule. Record code/contract drift and resolve with the maintainer; do not silently promote observed code into normative product behavior.
