---
type: Product Specification
title: "General requirements"
description: "Cross-cutting behavior that applies to every Taskmigo capability."
tags:
  - general
  - text
  - unicode
  - language
---

# General requirements

## Overview

Requirements here apply to every capability that handles the matching kind of data. Capability documents refer to them instead of restating them.

## Actors and Permissions

Every user who enters or reads text in Taskmigo. These requirements add no permissions and do not change what any actor may do.

## Functional Requirements

### GENERAL-FR-0001 — Support Unicode text

Taskmigo supports Unicode 17.0 for all text that users enter. A character is what a person perceives as one character, as defined by the Unicode 17.0 extended grapheme cluster rules, so an emoji, an accented letter, a flag or a joined emoji sequence is one character. Every minimum or maximum text length and every character count shown to users measures text this way.

### GENERAL-FR-0002 — Display in the user's language

Taskmigo displays its interface in English, Vietnamese or Japanese. Each user has a language setting that is either Follow sign-in provider or one specific language. With Follow sign-in provider, Taskmigo uses the language the sign-in provider reports for the user when it is one of the three supported languages; otherwise it uses the language the user's browser prefers, and English when that is not supported either. A specific language always applies, whatever the provider or browser reports. The setting belongs to the account, so it applies on every device the user signs in from. It changes only interface text, dates and numbers. Data that users or administrators entered, such as Ticket titles and Ticket Field names, is shown as entered and never translated.

### GENERAL-FR-0003 — Keep display preferences on the account

Each user has a theme color, Indigo or Blue, and a page width, Container or Fluid. Indigo and Container apply until the user chooses otherwise. The preferences belong to the account, so they apply on every device the user signs in from. They change only how screens look, never what a user may see or do, and every signed-in user manages their own.

## Acceptance Criteria

### GENERAL-AC-0001 — Count user-perceived characters

**Given** a text value has a maximum length of 10 characters,

**When** a user saves a value of ten emoji such as 🤣,

**Then** the value is accepted, and an eleventh emoji is rejected without modifying the stored data.

### GENERAL-AC-0002 — Follow the sign-in provider

**Given** a user whose language setting is Follow sign-in provider and whose provider reports Japanese,

**When** the user opens any screen,

**Then** the interface is shown in Japanese, and if the provider later reports an unsupported language the interface falls back to the browser's preferred language, then English.

### GENERAL-AC-0003 — Override with a specific language

**Given** a user whose provider reports Japanese,

**When** the user chooses Vietnamese in Account,

**Then** every screen is shown in Vietnamese from the next page on every device the user signs in from, until the user chooses another setting.

### GENERAL-AC-0004 — Keep entered data as entered

**Given** a Ticket titled in English and a user viewing Taskmigo in Vietnamese,

**When** the user opens the Ticket,

**Then** the interface text is Vietnamese and the Ticket title is unchanged.

### GENERAL-AC-0005 — Follow display preferences across devices

**Given** a user who chose the Blue theme color and the Fluid page width on one device,

**When** the user signs in on another device,

**Then** screens use Blue and the full page width there until the user chooses otherwise.
