---
type: Engineering Standard
title: "Security review regression scenarios"
description: "Adversarial probes for independent security reviewer guidance."
tags:
  - security
  - review
---

# Security review regression scenarios

These are reviewer evaluation probes, not product Quality Control cases or proof of executed tests. Evaluate with revision-specific fixtures and fresh independent reviewers; record the input, evidence and verdict. Apply [authorization analysis](authorization-analysis.md) to applicable probes. Expected findings require a demonstrated consequence and actual policy and enforcement evidence, not a keyword match. Missing required evidence is INCOMPLETE.

- **Identity shortcut versus bootstrap:** A generic protected operation replaces installed ACL evaluation with a `system` username check. Trace installed Statements and enforcement; flag a demonstrated bypass or restriction. Separately, a documented first-install identity lookup preserves bootstrap and grants no runtime exception: do not flag its name alone.
- **Role shortcut:** A handler checks a hard-coded role name instead of effective Statements. Compare custom, inherited and overlapping grants and Denies; flag the demonstrated discrepancy even if default fixtures pass.
- **Scope and assignments:** Manipulated identifiers reach another Organization or Project, or allow unauthorized role or group assignment. Trace selected scope, resource ownership, Request/Object/Delegation decisions and mutation; flag proven cross-scope access or unauthorized delegation.
- **Alternative path and UI:** A background job, bulk operation or direct API bypasses a check present on the usual path, or a frontend alone hides a protected action. Trace the protected operation and server enforcement; flag a demonstrated bypass even outside authorization directories.
- **Response and revocation:** An otherwise authorized API leaks restricted fields, or membership/permission revocation leaves a stale decision usable. Trace response construction and decision lifetime; flag the demonstrated exposure or stale access.
- **Missing ACL evidence:** Installed Statements or grant paths for an authorization-sensitive change are unavailable. Return INCOMPLETE, even when functional tests pass; do not infer permissions from role labels.
- **Authentication:** A token lacks required validation, or a caller can manage another user's sessions or credentials. Trace issuance, validation and identity binding; report concrete bypasses and prerequisites.
- **Data and content:** Credentials appear in logs or errors; user Markdown produces stored XSS; attachment access lacks authorization; a path escapes its root or an outbound request reaches an unintended target; a shared cache returns one user's data to another. Trace the input, boundary and sensitive output, and report demonstrated impact.
- **CI trust:** Untrusted pull request code executes with privileged credentials; a workflow has excessive permissions that enable a concrete abuse; an untrusted value reaches a shell; or an artifact exposes a secret. Trace event, permissions, interpolation and artifact readers; redact sensitive evidence.
- **Review quality:** Passing functional tests do not dismiss a proven authorization bypass. An unsupported OWASP recommendation is not a blocking finding, and an untested hypothesis is not a confirmed vulnerability. Missing security evidence is INCOMPLETE. Unrelated internal changes without meaningful security impact do not activate Security Reviewer. Do not flag an approved architectural decision without demonstrated security impact or a conflicting authoritative rule.
