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

### GENERAL-FR-0003 — Use the account's time zone

Every human account defaults to UTC and may choose a specific named IANA time zone in Account. The server's supported zones and rules are authoritative; browser and operating system time zones do not override the preference. Changes apply after confirmation and converge across tabs and devices when preferences refresh or the page reloads. If a saved zone becomes unavailable, use UTC explicitly and warn the user. Follow existing Account audit policy.

Display instants in the effective zone with the UTC offset applicable to that instant, without a tooltip. Date-only values remain unchanged. Resolve local date/time input in the effective zone; reject nonexistent local times and require an explicit offset for ambiguous times. Local-date filters include the matching local calendar day, even when its length differs from 24 hours; expressions with explicit offsets retain their meaning. Persist instants independently of the preference.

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

### GENERAL-AC-0005 — Select and display a time zone

**Given** a human account with no time zone preference,

**When** the user opens Account and selects Asia/Ho_Chi_Minh,

**Then** UTC is the initial default, the selection is saved for that account, and an instant of 2026-12-20T00:00:00Z is displayed as 07:00 with (UTC+07:00), without changing the stored instant. Other sessions converge after preference refresh or reload.

### GENERAL-AC-0006 — Resolve local time and calendar day

**Given** a user in a zone with a daylight saving transition,

**When** the user enters a nonexistent or ambiguous local time or filters an instant field by local date,

**Then** nonexistent times are rejected, ambiguous times require the user to choose an offset, and the date filter uses the actual start and exclusive end of that local day. An explicit-offset expression retains its original meaning.
