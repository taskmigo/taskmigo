---
type: Engineering Standard
title: "Spring Boot 4 Testing (Unit + Integration)"
description: "Unit and integration testing standards for the server."
tags:
  - server
  - testing
---

# Spring Boot 4 Testing (Unit + Integration)

Standards for writing consistent, high-quality tests for Spring Boot 4 (Java) code — both isolated unit tests and full-stack integration tests — following one fixed convention so tests across the codebase look and read the same way.

Stack assumed: JUnit 5, Mockito, AssertJ, Testcontainers, Spring Boot Test.

## Native AI-DLC integration

Use the native Testing Contract, selected test strategy, Code Generation and Build and Test stages for general test planning and execution when the engine schedules them. Do not produce a second test plan or rerun a test solely because these standards also apply; reuse fresh evidence for the same revision and command. The conventions and templates below remain required for Taskmigo tests, and additional real-boundary regression coverage must not be skipped because of an upstream profile or generic test-count guideline. In connector-only sessions, apply these standards directly and obtain actual CI evidence when local execution is unavailable.

## Step 0: Decide unit vs integration test

Ask this before writing anything: **does this test need real collaborators (DB, HTTP layer, Spring context) to be meaningful, or can it verify behavior with the real object under test and everything else mocked?**

| Use a **unit test** when...                                                   | Use an **integration test** when...                                                                             |
| ----------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Testing business/validation logic inside a single class                       | Testing DB constraints, triggers, or Flyway-managed schema behavior                                             |
| The class's collaborators can be faithfully mocked (repository, client, etc.) | Testing wiring across layers (controller → service → repository → DB)                                           |
| You want fast, no-context feedback (milliseconds)                             | Testing actual HTTP request/response handling, serialization, status codes                                      |
| Testing a `@Service`, mapper, validator, or util in isolation                 | Testing Spring Security / OIDC filter chains, `@ConfigurationProperties` binding, or anything context-dependent |

If both apply — e.g. a service with real logic AND a controller endpoint exposing it — write both: a unit test for the logic, an integration test for the wiring. Don't use `@SpringBootTest` to unit-test pure logic; it's slow and tests the wrong thing.

If it's unclear which one a request needs, ask the user rather than guessing — this determines the whole test structure.

## Business failure and HTTP contract testing

Apply the [Business Requirement Coverage Check](../../../.agents/skills/taskmigo-delivery/SKILL.md#business-requirement-coverage-check) when selecting server scenarios. In particular:

- Expected business failures crossing an application boundary must use typed, transport-neutral domain errors with an explicit failure category. Domain predicates may express eligibility; the application service can translate the result into the appropriate typed failure. Reuse the existing domain exception mapping rather than adding HTTP dependencies to domain or application code. Do not classify expected business failures by exception message text or convert unexpected internal failures into client errors.
- For each affected success or failure that has an HTTP contract, exercise the real relevant HTTP boundary, including security, validation, exception translation and serialization when applicable. Assert the expected HTTP status, stable machine-readable error code and response envelope or fields defined by the contract. A generic exception assertion, a database rejection, an OpenAPI response declaration or a mocked browser response does not prove the actual HTTP result.
- For rejected mutations, also establish that no unintended state change was committed. For lifecycle transitions, verify relevant identity, historical data, eligibility and recovery invariants. Choose the least expensive layer that proves each outcome; use deployed E2E for critical cross-component behavior, not for exhaustive permutations already proved at a lower layer.
- Negative tests must reject the actual incorrect alternative (for example, HTTP 500 instead of the expected 409, or an incorrect failure category), not merely assert that the operation failed.

Example: a retired Ticket Type must reject new Ticket creation as a business conflict, leave existing Tickets and their pinned Templates intact, and become eligible again after reactivation. Test the domain failure category, real HTTP conflict contract and persisted effects at their owning boundaries. A mock-backed Type selector can establish UI exclusion but cannot establish backend rejection.

## Step 1: Pick the template

Two ready-to-copy templates are bundled in `assets/`:

- `assets/UnitTestTemplate.java` — Mockito-based unit test for a service class, using `@ExtendWith(MockitoExtension.class)`, `@Mock`/`@InjectMocks`, and `@Nested` classes grouping tests by method-under-test.
- `assets/IntegrationTestTemplate.java` — Testcontainers-based integration test for a controller, using `@SpringBootTest(webEnvironment = RANDOM_PORT)`, a `PostgreSQLContainer` wired via `@ServiceConnection` (Spring Boot's built-in Testcontainers auto-configuration), and `WebTestClient`.

Copy the relevant template, then adapt class/method names and logic to the class actually under test. Don't invent a different structure — keep the same annotations, package layout, and comment style so all tests in the codebase stay consistent.

## Step 2: Required conventions (non-negotiable)

Every test method MUST have:

1. **`@DisplayName`** — a plain-English sentence describing the scenario, e.g. `@DisplayName("should throw IllegalArgumentException when name is blank")`. Not a restatement of the method name in different casing — write it as a sentence a non-Java-reader could understand.
2. **A Javadoc-style comment block directly above the method** (above `@Test`/`@DisplayName`, not inside the body) explaining what the test verifies, in detail — this is the primary documentation for maintaining the test later, so err on the side of more detail. Always three parts:
   - **Verifies that** — one sentence, the behavior under test, in plain language.
   - **Given** — the specific input/state/condition, including concrete values (e.g. "a request with name = blank string", "example id 999999 that does not exist").
   - **Expect** — the specific, concrete outcome (return value, exception, HTTP status, DB state, mock interaction) — not just "it works."

   ```java
   /**
    * Verifies that creating an example with a valid request persists it and
    * returns the persisted entity to the caller.
    *
    * Given: a valid ExampleRequest with name = "name".
    * Expect: repository.save() is invoked exactly once, and the returned
    * Example has id = 1 and name = "name".
    */
   @Test
   @DisplayName("should save and return example when input is valid")
   void shouldSaveAndReturnExampleWhenInputIsValid() { ... }
   ```

   Write this before writing the test body — if you can't fill in Given/Expect with concrete values, the test isn't specific enough yet.

3. **Method name in `shouldExpectedBehaviorWhenCondition` format** — e.g. `shouldSaveAndReturnExampleWhenInputIsValid`, `shouldReturn404WhenExampleNotFound`. Always starts with `should`, always includes `when`.
4. **Arrange / Act / Assert structure**, marked with `// Arrange`, `// Act`, `// Assert` comments (or `// Act + Assert` when they're one fluent call, e.g. `assertThatThrownBy`). These stay short — the _why_ now lives in the Javadoc above; these just mark the three phases.
5. **AssertJ assertions** (`assertThat(...)`), not raw JUnit `assertEquals`/`assertTrue`. Use fluent chains: `assertThat(result.name()).isEqualTo(...)`.

Class naming: `XxxTest` for unit tests, `XxxIntegrationTest` for integration tests, both in `src/test/java` mirroring the main package structure (test for `com.workastra.example.ExampleService` lives at `com.workastra.example.ExampleServiceTest`).

## Step 3: Best practices

**Unit tests (Mockito):**

- Mock only _direct_ collaborators of the class under test — don't mock things two layers deep.
- One behavior per test. If a test needs "and" in its description to explain what it checks, split it.
- Use `@Nested` classes to group tests by the method under test (see template) once a test class covers more than ~2 methods.
- Prefer `verify(mock).method(...)` only when the interaction itself is the thing being tested (e.g. "was the repository called") — don't verify things already covered by the returned value.
- Don't use `@MockBean`/`@SpringBootTest` for pure unit tests — that's what makes them slow. Plain `@ExtendWith(MockitoExtension.class)` is enough.

**Integration tests (Testcontainers):**

- Use `@ServiceConnection` (Spring Boot's Testcontainers integration) instead of manually wiring `@DynamicPropertySource` — less boilerplate, less to get wrong.
- Reuse containers across test classes where possible (a shared static container or Testcontainers' reuse mode) instead of starting a fresh container per class — this is the single biggest lever on integration test suite speed.
- PostgreSQL integration tests use the shared `:testing:postgres` module and `@ResettablePostgresTest`. A Spring Test listener restores the database before each test method, before scenario setup and test-managed transactions. An administrative JDBC session connects to `postgres`, is opened lazily and is owned by the reset fixture (closed with its Spring context); it never connects to the database being replaced and never transparently retries DDL. The fixture captures the actual initialized database (Flyway schema plus any application bootstrap data) once per cached context, seals the template and retains the already initialized source database for the first scenario; subsequent resets suspend borrowing and replace the disposable database from the template. The first capture still suspends the pool, rejects borrowed connections and drains existing backends. The benchmark verifies the first capture preserves the original database OID and the next reset replaces it. It verifies datasource ownership and rejects active borrowed connections. After pool suspension and eviction, the administrative session synchronously drains only the disposable database's remaining backends before DROP. The drain signals each observed backend once with zero termination timeout, then uses Awaitility on the owning JDBC thread to check for disappearance at 1 ms intervals within a one-second polling budget and a one-second JDBC query timeout. It is also used during template capture while new connections are blocked. A timeout or interruption fails the reset; no unsuccessful DDL is retried. The final forced DROP retains its existing protection against unexpected backend activity. Explicit `PostgresDatabaseReset.reset()` is reserved for tests that intentionally restore the database mid-scenario. Reset mutable test-bean state separately. Keep tests sequential; evict the context if in-memory state cannot safely be reused. Do not put scenario-specific database writes in constructors or class-level setup.
- For storage experiments, run `./gradlew :testing:postgres:postgresResetBenchmark` from `server/` on a Linux Docker runner. The opt-in benchmark uses the canonical Flyway schema, five warmups and twenty measured resets in each of two counterbalanced rounds per variant (volume WAL_LOG, tmpfs WAL_LOG, tmpfs FILE_COPY/COPY, tmpfs FILE_COPY/CLONE). The regular CI suite uses FILE_CLONE with tmpfs via `TASKMIGO_TEST_POSTGRES_CLONE_STRATEGY=FILE_CLONE`; local runs default to WAL_LOG. The benchmark explicitly selects the replacement strategy and configures file_copy_method on its administrative session. CLONE measures PostgreSQL's kernel-copy path, not proof of shared filesystem blocks. It checks restoration on every iteration, measures reset and first checkout/query separately, verifies the filesystem, and records allocated storage and container memory peak where cgroup v2 exposes it. No timing assertion or benchmark is part of the ordinary test task. The local default is Docker volume storage; set `TASKMIGO_TEST_POSTGRES_STORAGE=TMPFS` to opt into a 512 MiB bounded mount on a compatible Linux Docker engine. The full-suite CI trial validated this configuration with all test outcomes intact. Ordinary CI no longer runs the benchmark or samples storage at class boundaries.
- Use the shared PostgreSQL fixture consistently across Migration, Web (including HTTP, identity and authorization scenarios), Ticket, EAV, and OpenAPI generator tests. Keep business-specific startup seed configuration separate from the container and reset mechanics. SQL constraint tests may retain their minimal boot configuration. Unit tests with mocked persistence do not start a database.
- Prefer Spring's test slices (`@DataJpaTest`, `@WebMvcTest`) over full `@SpringBootTest` when the test doesn't actually need the whole context — full `@SpringBootTest` should be reserved for true end-to-end scenarios.
- Assert on the actual persisted/returned state (DB row, HTTP response body), not just "no exception was thrown."
- Don't share mutable state between test methods; each test should be able to run alone and in any order.

**Both:**

- No test logic (loops, conditionals) inside a test method — if you need that, it's a sign the test is doing too much or needs parameterization (`@ParameterizedTest`).
- Test data via small builder/factory helpers when a class has many fields, so each test only sets what it actually cares about.
- Never leave a test that only exists to "keep coverage up" without a real behavior it verifies — every test's `@DisplayName` should describe a behavior someone would notice if it broke.

## Step 4: Verify

After writing the test, check:

- [ ] Every test method has `@DisplayName` and a `should...When...` name
- [ ] Every test has an Arrange comment explaining _why_, not just _what_
- [ ] Unit test has no Spring context (`@ExtendWith(MockitoExtension.class)` only); integration test boots one on purpose
- [ ] Assertions use AssertJ
- [ ] The test actually fails if you break the behavior it claims to verify (mentally trace this, or run it against a deliberately broken version if unsure)
