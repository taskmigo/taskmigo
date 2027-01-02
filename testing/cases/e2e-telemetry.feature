Feature: End-to-end test telemetry
  Requirements: docs/product/general.md.

  Rule: Execution context and causal relationships

    @feature/platform @feature/tooling @none @integration @high
    Scenario: E2E-TELEMETRY-TC-0001: Parallel test attempts and repeated invocations in different projects and shards have distinct traces and the correct execution mappings.

    @feature/platform @feature/tooling @none @e2e @high
    Scenario: E2E-TELEMETRY-TC-0002: A failed attempt remains queryable with its own trace after a successful retry and environment teardown.

    @feature/platform @feature/tooling @none @e2e @high
    Scenario: E2E-TELEMETRY-TC-0003: Concurrent browser operations retain their own causal parents across SDK, Kernel, workers, application HTTP and backend HTTP.

    @feature/platform @feature/tooling @none @integration @high
    Scenario: E2E-TELEMETRY-TC-0004: A worker failure or timeout remains visible in the originating operation without contaminating a later operation.

    @feature/platform @feature/tooling @none @integration @medium
    Scenario: E2E-TELEMETRY-TC-0005: Completed test steps retain their original timing, outcome and parent without duplicate span identities.

    @feature/platform @feature/tooling @none @integration @high
    Scenario: E2E-TELEMETRY-TC-0006: A later test does not inherit context from an earlier test in the same worker or browser.

  Rule: Privacy and isolation

    @feature/platform @feature/tooling @none @e2e @high
    Scenario: E2E-TELEMETRY-TC-0007: Requests and redirects to unrelated origins receive no test trace headers.

    @feature/platform @feature/tooling @none @e2e @high
    Scenario: E2E-TELEMETRY-TC-0015: [#880] Test RPC context is initialized only on the approved application origin, including when frames or navigation reach another origin.

    @feature/platform @feature/tooling @none @integration @high
    Scenario: E2E-TELEMETRY-TC-0008: Credentials, tokens, cookies, authorization headers, sensitive payloads and SQL parameter values never appear in exported telemetry or diagnostics artifacts.

    @feature/platform @feature/tooling @none @integration @high
    Scenario: E2E-TELEMETRY-TC-0009: Release builds and default deployments exclude integration-only telemetry instrumentation.

  Rule: Capture and artifact reliability

    @feature/platform @feature/tooling @none @integration @high
    Scenario: E2E-TELEMETRY-TC-0010: An unavailable exporter leaves the functional test result unchanged, reports incomplete capture and finishes shutdown within its bound.

    @feature/platform @feature/tooling @none @integration @medium
    Scenario: E2E-TELEMETRY-TC-0011: Rotated telemetry chunks remain queryable without duplicate spans and a truncated chunk is reported as incomplete.

    @feature/platform @feature/tooling @none @integration @medium
    Scenario: E2E-TELEMETRY-TC-0012: Existing diagnostics commands can read test execution, error, query, render and worker evidence from the artifact.

    @feature/platform @feature/tooling @none @integration @high
    Scenario: E2E-TELEMETRY-TC-0013: A failing Collector leaves the functional test result unchanged and reports incomplete capture.

    @feature/platform @feature/tooling @none @integration @high
    Scenario: E2E-TELEMETRY-TC-0016: [#880] Malformed browser diagnostic records do not change the test result and are reported as dropped evidence.

    @feature/platform @feature/tooling @none @integration @high
    Scenario: E2E-TELEMETRY-TC-0014: Dropped telemetry is counted and reported as incomplete capture.
