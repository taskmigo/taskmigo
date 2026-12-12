---
type: Engineering Standard
title: "Regular expressions"
description: "Safe server regular expression conventions."
tags:
  - server
  - security
---

# Regular expressions

Use RE2/J for server runtime matching, especially inputs that cross an external trust boundary. The dependency is pinned in the server version catalog. The runtime architecture tests reject direct dependencies on the Java backtracking regex package.

## Jakarta validation

The shared Spring Foundation includes standard Jakarta XML constraint mappings that replace the built-in `@Pattern` validator with `Re2PatternValidator`. Use the existing annotation, including its message and groups. Keep `@Size` or domain length checks when the field has a length contract; validation order is not guaranteed.

Patterns use RE2/J syntax and whole-input matching. Null remains valid for `@Pattern`; use `@NotNull` independently when required. Supported flags are `CASE_INSENSITIVE` (RE2/J Unicode case folding), `MULTILINE` and `DOTALL`. Other flags and unsupported syntax fail at constraint initialization. No Java-engine fallback is allowed. Do not disable XML configuration when creating a validator factory. The replacement applies to factories that load the shared mapping on the application classpath.

## Runtime safeguards

- Compile fixed patterns once and use full matching where the contract requires it.
- Avoid `String.matches`, `replaceAll` and regex-based `split` for untrusted input; prefer literal string operations or a reviewed RE2/J expression.
- Bound user-defined expressions and input sizes independently of matching complexity. Authorization Statement paths retain their existing restricted syntax and complexity limits.
- Keep database regex constraints and client-side validation independently bounded; the Jakarta override does not change their engines.
- Verify unsupported declarations, invalid input, long input, null semantics and constraint metadata in regression tests.
