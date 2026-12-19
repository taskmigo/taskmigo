---
type: Product Specification
title: "General requirements"
description: "Cross-cutting behavior that applies to every Taskmigo capability."
tags:
  - general
  - text
  - unicode
---

# General requirements

## Overview

Requirements here apply to every capability that handles the matching kind of data. Capability documents refer to them instead of restating them.

## Actors and Permissions

Every user who enters or reads text in Taskmigo. These requirements add no permissions and do not change what any actor may do.

## Functional Requirements

### GENERAL-FR-0001 — Support Unicode text

Taskmigo supports Unicode 17.0 for all text that users enter. A character is what a person perceives as one character, as defined by the Unicode 17.0 extended grapheme cluster rules, so an emoji, an accented letter, a flag or a joined emoji sequence is one character. Every minimum or maximum text length and every character count shown to users measures text this way.

## Acceptance Criteria

### GENERAL-AC-0001 — Count user-perceived characters

**Given** a text value has a maximum length of 10 characters,

**When** a user saves a value of ten emoji such as 🤣,

**Then** the value is accepted, and an eleventh emoji is rejected without modifying the stored data.
