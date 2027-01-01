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

Taskmigo supports Unicode 17.0 for all text that users enter. A character is what a person perceives as one character, as defined by the Unicode 17.0 extended grapheme cluster rules, so an emoji, an accented letter, a flag or a joined emoji sequence is one character. Every minimum or maximum text length and every character count shown to users measures text this way. Names that people read follow [GENERAL-FR-0006](#general-fr-0006--normalize-and-check-names-that-people-read).

### GENERAL-FR-0002 — Display in the user's language

Taskmigo displays its interface in English, Vietnamese or Japanese. Each user has a language setting that is either Follow sign-in provider or one specific language. With Follow sign-in provider, Taskmigo uses the language the sign-in provider reports for the user when it is one of the three supported languages; otherwise it uses the language the user's browser prefers, and English when that is not supported either. A specific language always applies, whatever the provider or browser reports. The setting belongs to the account, so it applies on every device the user signs in from. It changes only interface text, dates and numbers. Data that users or administrators entered, such as Ticket titles and Ticket Field names, is shown as entered and never translated.

### GENERAL-FR-0003 — Keep display preferences on the account

Each user has a theme color, Indigo or Blue. Indigo applies until the user chooses otherwise. The preferences belong to the account, so they apply on every device the user signs in from. They change only how screens look, never what a user may see or do, and every signed-in user manages their own.

### GENERAL-FR-0004 — Show times in the account's time zone

Each user has a time zone, and Taskmigo shows every date and time in it. It belongs to the account, so it applies on every device the user signs in from, whatever the language or the device says. Every signed-in user manages their own, without a permission, and choosing one records no audit event. UTC applies until the user chooses; Taskmigo never applies another time zone without that choice, but offers the one of the device once ([WORKSPACE-UI-0009](workspace.md#workspace-ui-0009--time-zone-of-the-workspace)).

- **Display:** A date with a time carries the offset that applied at that moment, such as Dec 20, 2026, 09:30 (UTC+07:00), visible without a tooltip. UTC shows (UTC+00:00). The value of a date and time Field also shows its seconds when it has some. Where a list shows only the date, it is the local date without an offset. A DATE value has no time zone and never changes. JSON shown as data keeps its ISO text. The language decides the date format, not the time zone.
- **Names:** Each place appears once, under its current IANA name, such as Asia/Ho_Chi_Minh. An old name, such as Asia/Saigon, is accepted and saved as the current one. Technical names, such as Etc/GMT+7, are neither offered nor accepted, except UTC.
- **Rules:** One set of time zone rules, supplied by the server, decides every offset, including daylight saving time and offsets that are not whole hours. Different rules in a browser change nothing. The rules cover changes up to 2100; later dates keep the last offset. Some calculations using historical offsets containing seconds can differ by one millisecond; displaying an existing value or changing the time zone does not change its stored instant.
- **Meaning:** Changing the time zone changes only how times look. Stored times, Ticket versions, history, retention, sorting and filter expressions stay as they are.
- **Failure:** While the time zone loads, a placeholder stands in for each time. If it cannot be read, times show in UTC with their offset. A stored time zone that Taskmigo no longer supports stays stored, and times show in UTC. In both cases the workspace says so. A rejected or failed change keeps the previous time zone.

### GENERAL-FR-0005 — Enter times in the account's time zone

Every date and time is entered in the time zone of the account, by the same rules that show it ([GENERAL-FR-0004](#general-fr-0004--show-times-in-the-accounts-time-zone)), whatever the device says. The value is stored as a moment, so each reader sees it in their own time zone.

- **Input:** A date and time has one input for the date and one for the time. Below them stand the name of the time zone and the offset of the entered value. Seconds are possible but not asked for. A date without a time, or a time without a date, is refused, not saved as empty. The inputs themselves follow the language of the browser; every text around them follows the interface language. A DATE input shows neither a time zone nor an offset.
- **Clock changes:** A local time that does not exist, because the clocks jump over it, is refused, and the input names the jump. When a local time occurs twice, both offsets are offered, the earlier moment first and none preselected, and the value counts only once the user has chosen. The choice stays for other times of that day that occur twice.
- **Limits:** The minimum and maximum of a value stand beside the input, each with the offset of its own date, and compare as moments. The last moment that can be entered is the end of the year 9999 in UTC.
- **Open forms:** An open form follows the account's time zone when it changes. A complete value keeps its moment and shows the corresponding local time; an unfinished value keeps the text entered and must be completed in the new time zone. No offset is chosen automatically for an ambiguous time.
- **Unchanged values:** A value that is not changed, or is entered again as the same moment, keeps its exact stored moment.
- **Failure:** While the time zone loads, or when it cannot be read, a date and time shows its stored value but cannot be changed. The other values can still be changed and saved. When the account's time zone is no longer supported, times are entered in UTC.

### GENERAL-FR-0006 — Normalize and check names that people read

Organization names, Ticket Field labels and ENUM option labels follow one Unicode 17.0 policy. It is Taskmigo's own profile: it borrows rules from Unicode normalization, RFC 5892 and Unicode Technical Standard #39, and claims conformance to neither RFC 8266 nor UTS #39. It does not apply to keys or other identifiers, which keep their own stricter rules.

A name is normalized when it is entered, and only the normalized name is stored and shown:

- spaces, tabs and line breaks around it are removed;
- every space of any kind, also a single no-break or narrow no-break space, becomes an ordinary one, and several in a row become one;
- it gets Unicode normalization form C. Letter case, full-width and other compatibility characters and digits of every writing system stay as entered. Form C does replace the few characters that Unicode treats as the very same as another one, such as the compatibility ideograph U+FA19 with `神`.

Every writing system, mixed scripts, mixed digit systems, punctuation, symbols and emoji are accepted, and names that look alike are not refused for that. A normalized name is refused when:

- it has a line break inside, or another control character;
- it shows nothing: it has no letter, number, punctuation mark or symbol that takes visible place (a number sign drawn around digits, such as the Arabic end of ayah, is none of these), whatever invisible characters, fillers, combining marks or selectors it holds;
- it holds, anywhere, a blank Braille pattern (U+2800), a Hangul or other filler letter, a private-use or unassigned code point, an unpaired surrogate, or an invisible character outside the places below;
- a combining mark has no character before it (a space does not count), the same nonspacing or enclosing mark comes twice in a row, or more than four such marks come in a row, counted on the decomposed name (normalization form D);
- the entry is longer than 4,000 UTF-16 code units.

Invisible characters are accepted only where they change what is written:

| Character                               | Accepted                                                                                                                                                                      |
| --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Zero-width joiner (U+200D)              | After or directly before a virama, before a Khmer consonant shifter, between two emoji, or beside a letter that joins on that side, as in Arabic                              |
| Zero-width non-joiner (U+200C)          | After or directly before a virama, before a Khmer consonant shifter, or between letters that join                                                                             |
| Variation selector                      | Where it makes a sequence that Unicode defines, as a standardized or emoji variation sequence; an ideographic selector after a Han ideograph; U+180F after a Mongolian letter |
| Tag characters                          | In the emoji flags of England, Scotland and Wales                                                                                                                             |
| Combining grapheme joiner (U+034F)      | Between a character and a combining mark                                                                                                                                      |
| Mongolian vowel separator (U+180E)      | Between Mongolian letters                                                                                                                                                     |
| Format controls of Egyptian hieroglyphs | After a hieroglyph or another such control                                                                                                                                    |

The blanks of Egyptian hieroglyphs (U+13441, U+13442) and the Khitan filler (U+16FE4) are part of how their scripts write, so they stay beside visible characters; alone they show nothing.

So a zero-width space, a soft hyphen, a word joiner, a direction mark and a byte order mark are refused inside a name, also where a language would use one of them.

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

**Given** a user who chose the Blue theme color on one device,

**When** the user signs in on another device,

**Then** screens use Blue there until the user chooses otherwise.

### GENERAL-AC-0006 — Show the same moment in another time zone

**Given** a Ticket date and time stored as 2026-12-20T00:30:00Z,

**When** the user changes their time zone from UTC to America/New_York,

**Then** it shows Dec 19, 2026, 19:30 (UTC-05:00) instead of Dec 20, 2026, 00:30 (UTC+00:00), a summer time shows (UTC-04:00), and the stored value is unchanged.

### GENERAL-AC-0007 — Answer the time zone suggestion once

**Given** a user who never chose a time zone and whose device uses Asia/Ho_Chi_Minh, also when the device reports it as Asia/Saigon,

**When** the user chooses Use Asia/Ho_Chi_Minh or Keep UTC,

**Then** that time zone is saved for the account, and the suggestion does not return on any device.

### GENERAL-AC-0008 — Keep the time zone when a change is refused

**Given** a user whose time zone is Asia/Ho_Chi_Minh,

**When** an unsupported or technical name is submitted, or saving fails,

**Then** the time zone stays Asia/Ho_Chi_Minh, and an old name such as Asia/Saigon is saved as Asia/Ho_Chi_Minh.

### GENERAL-AC-0009 — Use current time zone rules

**Given** a release of Taskmigo,

**When** 2026-12-25T03:00:00Z is shown,

**Then** America/Winnipeg is UTC-05:00, America/Edmonton UTC-06:00, Africa/Casablanca UTC+00:00 and America/Havana UTC-04:00, as published in IANA 2026f.

### GENERAL-AC-0010 — Refuse a time that does not exist

**Given** a user whose time zone is America/New_York,

**When** the user enters March 8, 2026, 02:30,

**Then** it is refused, with the reason that the clocks go from 02:00 to 03:00.

### GENERAL-AC-0011 — Choose between two moments of the same time

**Given** a user whose time zone is America/New_York,

**When** the user enters November 1, 2026, 01:30,

**Then** the user chooses UTC-04:00 or UTC-05:00 before it can be saved, which stores 2026-11-01T05:30:00Z or 2026-11-01T06:30:00Z.

### GENERAL-AC-0012 — Update the time zone of an open form

**Given** a form with an entered date and time, opened in Asia/Ho_Chi_Minh,

**When** the user changes the time zone of the account to Asia/Tokyo and then saves the form,

**Then** the form names Asia/Tokyo and shows the same moment in that time zone; saving keeps the entered moment.
