# Tickets and dynamic fields

Requirements: [tickets.md](../../docs/product/tickets.md).

## Fields

- [x] TKT-001: A key preserves case and satisfies syntax and length constraints.\
      `@TICKET-FIELD-FR-0004` `@unit` `@medium`

  ```gherkin
  Scenario Outline:
    When a Field key for "<scenario>" is validated
    Then the key is <result>
    Examples:
      | scenario                         | result   |
      | a single lowercase letter        | accepted |
      | a camelCase key                  | accepted |
      | uppercase start, underscore and digit | accepted |
      | 200 uppercase letters            | accepted |
      | empty input                      | rejected |
      | a leading underscore             | rejected |
      | a leading digit                  | rejected |
      | a hyphenated key                 | rejected |
      | a trailing space                 | rejected |
      | a non-ASCII letter               | rejected |
      | 201 uppercase letters            | rejected |
  ```

- [x] TKT-002: Registering, renaming and archiving keep identity, key and type.\
      `@TICKET-FIELD-FR-0005` `@e2e` `@high`
- [x] TKT-003: Two registrations of one key at once create one Field.\
      `@TICKET-FIELD-FR-0006` `@integration` `@high`

  ```gherkin
  Scenario:
    Given no Field exists with key "priority"
    When two authorized managers concurrently register Fields with that key
    Then exactly one registration succeeds
    And exactly one Field exists with key "priority"
  ```

- [x] TKT-004: An archived Field cannot be archived again or enter a new Type.\
      `@TICKET-FIELD-AC-0001` `@integration` `@high`
- [ ] TKT-005: Archiving a Field while a Template that contains it is activated never leaves the archived Field in the new version.\
      `@TICKET-FIELD-FR-0006` `@integration` `@high`

  ```gherkin
  Scenario:
    Given an active Field is included in a proposed Template version
    When a manager archives the Field while another manager activates the version
    Then no new Template version is committed with a Field archived before activation
  ```

- [x] TKT-006: A denied request changes no Field.\
      `@TICKET-FIELD-FR-0004` `@integration` `@high`

## Labels and options

- [x] TKT-007: English is required, a blank translation is none, and an unsupported language is refused.\
      `@TICKET-FIELD-FR-0007` `@unit` `@medium`
- [x] TKT-008: Changing one language keeps the others.\
      `@TICKET-FIELD-FR-0007` `@integration` `@medium`
- [x] TKT-009: A published version keeps its labels when the registry changes.\
      `@TICKET-FIELD-AC-0002` `@unit` `@high`
- [x] TKT-010: A published option key stays reserved until the manager says that it is the same option.\
      `@TICKET-FIELD-AC-0003` `@unit` `@high`
- [x] TKT-011: Two versions that publish the same key at once do not both succeed.\
      `@TICKET-FIELD-FR-0008` `@integration` `@medium`

## Values

- [x] TKT-012: Length, number, date and date-time limits include both ends.\
      `@TICKET-FIELD-BR-0002` `@unit` `@high`
- [x] TKT-013: [#560] An emoji counts as one character, on the server and in the form.\
      `@GENERAL-AC-0001` `@unit` `@high`
- [x] TKT-014: [#653] Long, varied text is saved in full, with its history, and found by search.\
      `@TICKET-FR-0006` `@integration` `@high`
- [x] TKT-015: [#653] The largest value of every column fits into every index.\
      `@none` `@integration` `@high`
- [x] TKT-016: Zero, No and empty text are values, and a missing value stays missing.\
      `@TICKET-AC-0003` `@unit` `@high`
- [x] TKT-017: Several options are stored once each, in the order of the version.\
      `@TICKET-FIELD-FR-0009` `@integration` `@medium`
- [ ] TKT-018: A number entered in a Ticket or as a limit with more digits than the browser can hold is refused, and any other is saved unchanged.\
      `@TICKET-FIELD-BR-0002` `@unit` `@high`
- [ ] TKT-019: A new Template version never rounds a longer number limit that was set through the API.\
      `@TICKET-FIELD-BR-0002` `@unit` `@high`
- [ ] TKT-020: The Ticket form says why it refuses a long number and keeps the input.\
      `@TICKET-FIELD-BR-0002` `@TICKET-UI-0002` `@browser` `@medium`
- [ ] TKT-021: The Template editor says that a number limit has too many digits.\
      `@TICKET-FIELD-BR-0002` `@TICKET-FIELD-UI-0001` `@browser` `@medium`
- [ ] TKT-022: A refused Ticket value is explained in the interface language.\
      `@GENERAL-FR-0002` `@TICKET-UI-0002` `@browser` `@medium`

## Types

- [x] TKT-023: Creating stores the Type and its Template together or not at all.\
      `@TICKET-TYPE-FR-0003` `@integration` `@high`
- [x] TKT-024: A key that exists or a blank name is refused, also for two requests at once.\
      `@TICKET-TYPE-AC-0003` `@integration` `@medium`
- [x] TKT-025: Rename, retire and reactivate keep key, Template and Tickets.\
      `@TICKET-TYPE-AC-0002` `@e2e` `@high`
- [x] TKT-026: A retired Type accepts no new Ticket.\
      `@TICKET-TYPE-FR-0003` `@integration` `@high`
- [x] TKT-027: A color or icon change keeps the rest, and an invalid color changes nothing.\
      `@TICKET-TYPE-FR-0005` `@integration` `@medium`
- [x] TKT-028: A denied request changes no Type.\
      `@TICKET-TYPE-AC-0005` `@integration` `@high`

## Templates

- [x] TKT-029: A new version leaves the old one and its Tickets as they were.\
      `@TICKET-TEMPLATE-AC-0001` `@e2e` `@high`
- [x] TKT-030: Of two activations from the same version one succeeds.\
      `@TICKET-TEMPLATE-AC-0002` `@integration` `@high`
- [x] TKT-031: Invalid membership or rules leave every version unchanged.\
      `@TICKET-TEMPLATE-FR-0004` `@integration` `@high`
- [x] TKT-032: A denied activation changes no version.\
      `@TICKET-TEMPLATE-FR-0004` `@integration` `@high`

## Tickets

- [x] TKT-033: Creating records creator and Template version.\
      `@TICKET-FR-0004` `@unit` `@high`
- [x] TKT-034: Creating against a version that is no longer current creates nothing.\
      `@TICKET-AC-0002` `@integration` `@high`
- [x] TKT-035: An edit changes only what was sent, and clearing removes an optional value.\
      `@TICKET-FR-0006` `@integration` `@high`
- [x] TKT-036: An older Ticket is edited by the rules of its own version.\
      `@TICKET-AC-0005` `@unit` `@high`
- [x] TKT-037: Saving equal values keeps the update time.\
      `@TICKET-AC-0007` `@integration` `@medium`
- [x] TKT-038: An unknown Ticket reads as not found.\
      `@TICKET-FR-0006` `@integration` `@medium`
- [ ] TKT-039: Two saves of one Ticket at the same moment give one success and one conflict, never an unexpected error.\
      `@TICKET-FR-0006` `@integration` `@high`
- [x] TKT-040: A Ticket hidden by an access rule reads like a missing one.\
      `@TICKET-FR-0006` `@integration` `@high`
- [ ] TKT-041: A Ticket hidden by an access rule cannot be changed by its address.\
      `@TICKET-FR-0006` `@integration` `@high`

## Discussions

- [x] TKT-042: A comment moves its discussion to the top, counts, and changes neither the Ticket nor its history.\
      `@TICKET-AC-0008` `@integration` `@high`
- [x] TKT-043: Comments sent at the same time are all kept, counted and ordered.\
      `@TICKET-FR-0009` `@integration` `@high`
- [x] TKT-044: A comment never comes before the one it follows, also when server clocks differ.\
      `@TICKET-FR-0009` `@unit` `@medium`
- [x] TKT-045: Texts of exactly the longest length are accepted, and blank or longer ones store nothing.\
      `@TICKET-FR-0008` `@TICKET-FR-0009` `@unit` `@high`
- [ ] TKT-046: A text of only non-breaking spaces is refused by a direct request, as it is in the form.\
      `@TICKET-FR-0008` `@TICKET-FR-0009` `@unit` `@low`
- [ ] TKT-047: The longest Vietnamese, Japanese and emoji texts are stored, audited and read back unchanged.\
      `@TICKET-FR-0008` `@GENERAL-FR-0001` `@integration` `@high`
- [x] TKT-048: Whoever may not view a Ticket cannot list, read, start or comment, and learns nothing.\
      `@TICKET-AC-0009` `@integration` `@high`
- [x] TKT-049: A discussion of another Ticket reads like an unknown one.\
      `@TICKET-FR-0010` `@integration` `@high`
- [x] TKT-050: Adding can be denied while reading stays allowed.\
      `@TICKET-FR-0010` `@integration` `@high`
- [x] TKT-051: Commenting stays allowed when starting a discussion is denied.\
      `@TICKET-FR-0010` `@integration` `@medium`
- [x] TKT-052: Discussing needs no permission to edit the Ticket.\
      `@TICKET-FR-0010` `@integration` `@medium`
- [x] TKT-053: A discussion stays readable without a name after its author was erased.\
      `@TICKET-FR-0011` `@integration` `@high`
- [ ] TKT-054: An author sent by the client is ignored.\
      `@TICKET-FR-0011` `@integration` `@high`

## Finding Tickets

- [x] TKT-055: One Field finds Tickets across Types and versions, also when it is archived.\
      `@TICKET-QUERY-AC-0002` `@integration` `@high`
- [x] TKT-056: A filter on an option finds Single and Multiple values by the exact key.\
      `@TICKET-QUERY-FR-0006` `@TICKET-QUERY-AC-0003` `@integration` `@medium`
- [x] TKT-057: Access, scope and filter apply before paging and totals.\
      `@TICKET-QUERY-AC-0001` `@integration` `@high`
- [x] TKT-058: [#634] A date can be compared with less and greater than.\
      `@TICKET-QUERY-FR-0002` `@integration` `@high`
- [ ] TKT-059: Each of the seven Field types answers every operator and sort direction that the filter offers for it.\
      `@TICKET-QUERY-FR-0002` `@integration` `@high`
- [x] TKT-060: A page of twenty Tickets needs as many queries as a page of one.\
      `@none` `@integration` `@medium`

## Comment editing and revisions

- [ ] TKT-061: The author of a comment can edit it, readers see the latest text, and the comment keeps its identity, creation time and place in both orders.\
      `@TICKET-FR-0013` `@integration` `@high`
- [ ] TKT-062: Every saved change keeps the original and each later text with its editor and time, and each revision shows what was added and removed against the one before.\
      `@TICKET-FR-0013` `@integration` `@high`
- [ ] TKT-063: Saving an unchanged text, or cancelling, creates no revision and does not mark the comment as edited.\
      `@TICKET-FR-0013` `@integration` `@medium`
- [ ] TKT-064: An edit follows the text rules of a new comment: blank and more than 10,000 characters are refused, emoji, Vietnamese and Japanese are counted and kept exactly, and a refused edit changes nothing.\
      `@TICKET-FR-0009` `@unit` `@medium`
- [ ] TKT-065: A difference between two revisions never splits a character, also for emoji, Vietnamese with combining marks, Japanese and line breaks.\
      `@TICKET-FR-0013` `@unit` `@medium`
- [x] TKT-066: Of two edits made from the same text, on one server or two, the second is refused as out of date and neither text is silently lost.\
      `@TICKET-FR-0013` `@integration` `@high`
- [ ] TKT-067: A new text and its revision are stored together or not at all.\
      `@TICKET-FR-0013` `@integration` `@high`
- [ ] TKT-068: An edit sent from a page that does not yet know of a deletion is refused, and a deleted comment cannot be edited by any request.\
      `@TICKET-FR-0013` `@integration` `@high`
- [ ] TKT-069: A comment that existed before the change is shown with its text and is neither edited nor deleted, and editing it keeps that text as the original revision.\
      `@TICKET-FR-0013` `@integration` `@high`
- [ ] TKT-070: A revision by a User who was erased later stays readable without a name.\
      `@TICKET-FR-0011` `@integration` `@medium`

## Comment deletion, restore and purge

- [ ] TKT-071: A deleted comment stays in its place in both orders and in the comment count, with who deleted it and when, and no response gives its text, a part of it or its revisions.\
      `@TICKET-FR-0015` `@integration` `@high`
- [ ] TKT-072: Restoring before the deadline brings back the same comment with its latest text, all revisions and its creation time, and adds no comment to the count.\
      `@TICKET-FR-0014` `@TICKET-AC-0010` `@integration` `@high`
- [ ] TKT-073: A comment can be deleted and restored repeatedly, and every deletion and restoration stays recorded.\
      `@TICKET-FR-0015` `@integration` `@medium`
- [ ] TKT-074: Deleting or restoring twice, also at once or from another tab, changes it once and never moves the deadline of the current deletion.\
      `@TICKET-FR-0015` `@integration` `@high`
- [x] TKT-075: Each deletion keeps the retention days of that moment: a later change of the setting moves no existing deadline, and a deletion after a restore takes the new value.\
      `@TICKET-FR-0015` `@integration` `@high`
- [ ] TKT-076: Restore is accepted just before the deadline and refused at and after it, also when the purge has not run.\
      `@TICKET-FR-0015` `@unit` `@high`
- [ ] TKT-077: After the deadline the purge removes the text and every revision for good and keeps the comment, its discussion, author, creation time, deletion, purge time and place; raising the retention brings nothing back.\
      `@TICKET-FR-0015` `@TICKET-AC-0011` `@integration` `@high`
- [ ] TKT-078: The purge can run again, on several servers and after a failure or a long stop without harm, takes every expired comment and touches no other.\
      `@TICKET-FR-0015` `@integration` `@high`
- [ ] TKT-079: A restore and a purge at the same moment leave either the whole comment or the purged tombstone, never a restored comment without text or history.\
      `@TICKET-FR-0015` `@integration` `@high`
- [ ] TKT-080: The purge runs on schedule in an installed system without anybody starting it.\
      `@TICKET-FR-0015` `@integration` `@high`
- [ ] TKT-081: Once purged, a comment text is in no place the application keeps it, including audit events and the ACL log.\
      `@TICKET-FR-0015` `@integration` `@high`
- [x] TKT-082: A comment whose purge fails does not keep the other expired comments from being purged.\
      `@TICKET-FR-0015` `@unit` `@medium`

## Who may change comments

- [ ] TKT-083: The author and a User who was granted the action can edit, delete, restore and read revisions; anybody else is refused by direct request and nothing changes.\
      `@TICKET-FR-0014` `@integration` `@high`
- [ ] TKT-084: The System Operator Role alone lets nobody change the comment of another person.\
      `@TICKET-FR-0014` `@integration` `@high`
- [ ] TKT-085: An author who may no longer view the Ticket, or whom a Statement denies, can neither change the comment nor read its revisions.\
      `@TICKET-FR-0010` `@integration` `@high`
- [ ] TKT-086: A comment addressed through another discussion or Ticket reads like an unknown one for edit, delete, restore and revisions.\
      `@TICKET-FR-0010` `@integration` `@high`
- [ ] TKT-087: The ACL log explains an allowed or refused change of a comment with the values of that comment, never with those of a Ticket or none.\
      `@AUTHORIZATION-FR-0012` `@integration` `@medium`

## Order of discussions and comments

- [ ] TKT-088: Comments can be read oldest or newest first by creation time, edits, deletions and restores move none, and pages together hold each comment exactly once, also when times are equal.\
      `@TICKET-FR-0012` `@integration` `@high`
- [ ] TKT-089: Discussions can be read newest or oldest first by creation time, and pages together hold each discussion exactly once, also when times are equal.\
      `@TICKET-FR-0012` `@integration` `@high`
- [ ] TKT-090: The two saved orders are kept for each User alone, have the specified default until one is chosen, and saving one changes neither the other nor language, color or time zone, also at the same moment.\
      `@TICKET-FR-0012` `@integration` `@high`
- [ ] TKT-091: Erasing a User removes their saved orders.\
      `@TICKET-FR-0012` `@integration` `@medium`

## Comment retention setting

- [ ] TKT-092: A new and an upgraded installation keep deleted comments 7 days, and running the migration again or restarting keeps a changed value.\
      `@TICKET-FR-0015` `@integration` `@high`
- [ ] TKT-093: Only a System Operator can read and change the comment retention; an ordinary User is refused by direct request.\
      `@TICKET-FR-0015` `@integration` `@high`
- [ ] TKT-094: Zero, negative, fractional, empty and non-numeric retention is refused and the value stays.\
      `@TICKET-FR-0015` `@unit` `@medium`
- [ ] TKT-095: Changing the comment retention leaves User retention as it was, and the other way round.\
      `@TICKET-FR-0015` `@integration` `@high`
- [ ] TKT-096: A change of the comment retention records the old and new value, who made it and when.\
      `@TICKET-FR-0015` `@integration` `@medium`
- [ ] TKT-097: Two changes of the comment retention at the same moment each record the value that they really replaced.\
      `@TICKET-FR-0015` `@integration` `@medium`

## Reserved Field keys

- [x] TKT-603: Common Ticket attributes and expression words cannot be registered as custom Field keys.\
      `@TICKET-FIELD-FR-0004` `@unit` `@medium`

  ```gherkin
  Scenario:
    Given a custom Field key is a common Ticket attribute or expression word
    When the Field is registered
    Then registration is rejected
  ```
