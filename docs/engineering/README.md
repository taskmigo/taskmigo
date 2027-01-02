---
type: Engineering Standard
title: "Engineering"
description: "Entry point for engineering standards, setup and delivery."
tags:
  - engineering
  - navigation
---

# Engineering

- Start a change with the [contribution guide](../../CONTRIBUTING.md) and its [review workflow](standards/review-workflow.md).
- Follow the [release and versioning rules](standards/versioning.md).
- Choose where a test belongs with the [test layers standard](standards/test-layers.md).
- Apply [authorization analysis](standards/authorization-analysis.md) before authorization-sensitive changes and during independent Software Architect review.
- Review performance, clean code, structure and design with the [code review criteria](standards/code-review.md).
- Design packaging and deployment with the [deployment design criteria](standards/deployment-design.md).
- Let [independent Quality Control](standards/independent-quality-control.md) find what to test and review the result. It keeps the [test cases](../../testing/cases/README.md).
- Declare requirement metadata and bug title prefixes on tests and avoid duplicates with the [test traceability standard](standards/test-traceability.md).
- Check [server tests](server/testing.md), [Java documentation](server/java-documentation.md), [regular expressions](server/regular-expressions.md) or [TypeScript](client/native-typescript.md).

For troubleshooting, use the [task index](../index.md#find-guidance-by-task-or-symptom).

## Knowledge format

The active bundle starts at [docs/index.md](../index.md) ([Open Knowledge Format v0.3](https://github.com/open-knowledge-format/open-knowledge-format/blob/main/SPEC.md)), with one navigation entry point. Every active docs concept has frontmatter `type`, `title`, `description` and lowercase kebab-case `tags`. Types: Product Specification, UI Specification, Design System, Architecture, Engineering Standard, Runbook, Evidence. The root index carries bundle metadata only. Assets and instructions outside the bundle are not concepts; root DESIGN.md keeps its own format.

Keep descriptions short. Use `resource` and `sources` only for real provenance; add `generated` or `verified` only with real attestation, never from a CI pass. No version, date, status, author or log fields. Links outside docs are external to OKF consumers. CI validates structure, not meaning.
