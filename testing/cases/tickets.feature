Feature: Tickets and dynamic fields
  Requirements: docs/product/tickets.md.

  Rule: Fields

    @feature/ticket-fields @TICKET-FIELD-FR-0004 @unit @medium @automated
    Scenario Outline: TICKETS-TC-0001: A key preserves case and satisfies syntax and length constraints.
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

    @feature/ticket-fields @TICKET-FIELD-FR-0005 @e2e @high @automated
    Scenario: TICKETS-TC-0002: Registering, renaming and archiving keep identity, key and type.

    @feature/ticket-fields @TICKET-FIELD-FR-0006 @integration @high @automated
    Scenario: TICKETS-TC-0003: Two registrations of one key at once create one Field.
      Given no Field exists with key "priority"
      When two authorized managers concurrently register Fields with that key
      Then exactly one registration succeeds
      And exactly one Field exists with key "priority"

    @feature/ticket-fields @feature/ticket-types @TICKET-FIELD-AC-0001 @integration @high @automated
    Scenario: TICKETS-TC-0004: An archived Field cannot be archived again or enter a new Type.

    @feature/ticket-fields @feature/ticket-types @TICKET-FIELD-FR-0006 @integration @high
    Scenario: TICKETS-TC-0005: Archiving a Field while a Template that contains it is activated never leaves the archived Field in the new version.
      Given an active Field is included in a proposed Template version
      When a manager archives the Field while another manager activates the version
      Then no new Template version is committed with a Field archived before activation

    @feature/ticket-fields @TICKET-FIELD-FR-0004 @integration @high @automated
    Scenario: TICKETS-TC-0006: A denied request changes no Field.

  Rule: Labels and options

    @feature/ticket-fields @TICKET-FIELD-FR-0007 @unit @medium @automated
    Scenario: TICKETS-TC-0007: English is required, a blank translation is none, and an unsupported language is refused.

    @feature/ticket-fields @TICKET-FIELD-FR-0007 @integration @medium @automated
    Scenario: TICKETS-TC-0008: Changing one language keeps the others.

    @feature/ticket-fields @TICKET-FIELD-AC-0002 @unit @high @automated
    Scenario: TICKETS-TC-0009: A published version keeps its labels when the registry changes.

    @feature/ticket-fields @TICKET-FIELD-AC-0003 @unit @high @automated
    Scenario: TICKETS-TC-0010: A published option key stays reserved until the manager says that it is the same option.

    @feature/ticket-fields @TICKET-FIELD-FR-0008 @integration @medium @automated
    Scenario: TICKETS-TC-0011: Two versions that publish the same key at once do not both succeed.

    @feature/ticket-fields @feature/general @TICKET-FIELD-FR-0007 @GENERAL-FR-0006 @integration @high @automated
    Scenario Outline: TICKETS-TC-0104: Every way of writing a Field or option label stores and returns the normalized text.
      Given an authorized manager
      When they <write> with a label of separately typed accents and repeated spaces in English, Vietnamese and Japanese
      Then every response and later read shows the composed labels with single spaces

      Examples:
        | write                                                 |
        | register a Field                                      |
        | register an ENUM Field                                |
        | create a Type whose ENUM option has that label        |
        | change a Field label                                  |
        | replace a Field label in a new Template version       |

    @feature/ticket-fields @feature/general @TICKET-FIELD-FR-0007 @GENERAL-FR-0006 @integration @high @automated
    Scenario Outline: TICKETS-TC-0105: A label that shows nothing or holds a hidden character is refused in every language, and nothing changes.
      Given an authorized manager and a Field with labels in every language
      When they <write> and one text is <label>
      Then the request is refused as invalid input
      And no Field, option, Template version or label changes

      Examples:
        | write                                           | label                                  |
        | register a Field                                | an English label of U+2800             |
        | create a Type with an ENUM option               | a Japanese option label of U+3164      |
        | change a Field label                            | a Vietnamese text of only U+200B       |
        | change a Field label                            | an English label holding U+202E        |
        | replace a Field label in a new Template version | an English label holding U+202E        |

    @feature/ticket-fields @feature/general @TICKET-FIELD-FR-0007 @GENERAL-FR-0006 @GENERAL-FR-0001 @unit @medium @automated
    Scenario Outline: TICKETS-TC-0106: A label is measured after normalization: 200 characters fit, 201 and entries over 4,000 code units are refused, and a translation of only spaces is none.
      When a label is saved with <entered>
      Then it is <result>

      Examples:
        | entered                                             | result         |
        | 200 joined emoji with spaces around them            | accepted       |
        | 201 characters that lose one of two spaces in a row | accepted       |
        | 201 characters after normalization                  | refused        |
        | a short word and spaces, 4,001 code units in all    | refused        |
        | only no-break spaces and tabs as a translation      | no translation |
        | a null translation                                  | no translation |

    @feature/ticket-fields @feature/general @TICKET-FIELD-FR-0007 @GENERAL-FR-0006 @unit @low @automated
    Scenario: TICKETS-TC-0101: The Field forms refuse a label entry of more than 4,000 code units, also when it would be short after normalization.

    @feature/ticket-fields @feature/general @TICKET-FIELD-FR-0007 @GENERAL-FR-0006 @GENERAL-FR-0001 @unit @low @automated
    Scenario: TICKETS-TC-0102: The Field forms accept a label of 200 characters followed by the next-line character U+0085.

    @feature/ticket-fields @feature/general @TICKET-FIELD-FR-0007 @GENERAL-FR-0006 @integration @high @automated
    Scenario: TICKETS-TC-0107: Changing one language succeeds although another language holds a label saved before these rules, and that label stays.
      Given a Field stored earlier with a Japanese label that holds U+200B
      When an authorized manager changes only the English label
      Then the change succeeds and the Japanese label is unchanged
      And the Field can still be read

    @feature/ticket-fields @feature/ticket-types @feature/general @TICKET-FIELD-FR-0007 @GENERAL-FR-0006 @browser:fine @medium @automated
    Scenario: TICKETS-TC-0108: The Field and Template editors keep a refused label with its reason, and show a saved label normalized without a reload.
      Given the Field create form, the Field label editor and the Template editor
      When a label holding U+200B is saved
      Then the typed texts stay and a reason is shown for the refusal
      When the hidden character is removed and a label with double spaces is saved
      Then the Field label editor shows the label with single spaces

    @feature/ticket-fields @feature/ticket-types @feature/general @TICKET-FIELD-FR-0007 @GENERAL-FR-0006 @integration @medium @automated
    Scenario: TICKETS-TC-0109: An option label replaced in a new Template version is stored normalized, and a hidden character in it is refused without publishing.
      Given a Ticket Type whose ENUM option "one" is published
      When an authorized manager publishes a new Template version with double spaces in the label of "one"
      Then the new version shows the label with single spaces
      When they publish another version with U+200B in that label
      Then it is refused as invalid input and no version is added

    @feature/ticket-fields @feature/ticket-types @feature/general @TICKET-FIELD-FR-0007 @GENERAL-FR-0006 @browser:fine @medium @automated
    Scenario: TICKETS-TC-0103: The Field and Template editors accept a label that has 200 characters once it is normalized, though the typed text is longer.
      Given a label of 200 characters typed with a double space and a space at the end
      When an authorized manager saves it
      Then it is accepted and shown with its 200 characters

    @feature/ticket-fields @feature/ticket-types @feature/general @TICKET-FIELD-FR-0007 @GENERAL-FR-0006 @browser:fine @low @automated
    Scenario: TICKETS-TC-0099: After a new version is activated, the Template editor shows its labels as stored, without a reload.
      Given a Field label typed with a double space in the Template editor
      When an authorized manager activates the version
      Then the editor shows the label with single spaces without a reload

    @feature/ticket-fields @feature/tickets @feature/general @TICKET-FIELD-FR-0007 @GENERAL-FR-0006 @integration @medium @automated
    Scenario: TICKETS-TC-0100: Tickets of a Field whose stored label holds a hidden character can still be read.
      Given a Ticket whose Field and Template labels were stored earlier with U+200B
      When an authorized member reads the Ticket
      Then it is returned with those labels unchanged

  Rule: Values

    @feature/ticket-fields @TICKET-FIELD-BR-0002 @unit @high @automated
    Scenario: TICKETS-TC-0012: Length, number, date and date-time limits include both ends.

    @feature/ticket-fields @feature/general @GENERAL-AC-0001 @unit @high @automated
    Scenario: TICKETS-TC-0013: [#560] An emoji counts as one character, on the server and in the form.

    @feature/ticket-fields @feature/tickets @feature/audit @TICKET-FR-0006 @integration @high @automated
    Scenario: TICKETS-TC-0014: [#653] Long, varied text is saved in full, with its history, and found by search.

    @feature/ticket-fields @none @integration @high @automated
    Scenario: TICKETS-TC-0015: [#653] The largest value of every column fits into every index.

    @feature/ticket-fields @feature/tickets @TICKET-AC-0003 @unit @high @automated
    Scenario: TICKETS-TC-0016: Zero, No and empty text are values, and a missing value stays missing.

    @feature/ticket-fields @TICKET-FIELD-FR-0009 @integration @medium @automated
    Scenario: TICKETS-TC-0017: Several options are stored once each, in the order of the version.

    @feature/ticket-fields @feature/tickets @TICKET-FIELD-BR-0002 @unit @high
    Scenario: TICKETS-TC-0018: A number entered in a Ticket or as a limit with more digits than the browser can hold is refused, and any other is saved unchanged.

    @feature/ticket-fields @feature/ticket-types @TICKET-FIELD-BR-0002 @unit @high
    Scenario: TICKETS-TC-0019: A new Template version never rounds a longer number limit that was set through the API.

    @feature/ticket-fields @feature/tickets @TICKET-FIELD-BR-0002 @TICKET-UI-0002 @browser:fine @medium
    Scenario: TICKETS-TC-0020: The Ticket form says why it refuses a long number and keeps the input.

    @feature/ticket-fields @feature/ticket-types @TICKET-FIELD-BR-0002 @TICKET-FIELD-UI-0001 @browser:fine @medium
    Scenario: TICKETS-TC-0021: The Template editor says that a number limit has too many digits.

    @feature/ticket-fields @feature/tickets @feature/general @GENERAL-FR-0002 @TICKET-UI-0002 @browser:fine @medium
    Scenario: TICKETS-TC-0022: A refused Ticket value is explained in the interface language.

  Rule: Types

    @feature/ticket-types @TICKET-TYPE-FR-0003 @integration @high @automated
    Scenario: TICKETS-TC-0023: Creating stores the Type and its Template together or not at all.

    @feature/ticket-types @TICKET-TYPE-AC-0003 @integration @medium @automated
    Scenario: TICKETS-TC-0024: A key that exists or a blank name is refused, also for two requests at once.

    @feature/ticket-types @feature/tickets @TICKET-TYPE-AC-0002 @e2e @high @automated
    Scenario: TICKETS-TC-0025: Rename, retire and reactivate keep key, Template and Tickets.

    @feature/ticket-types @feature/tickets @TICKET-TYPE-FR-0003 @integration @high @automated
    Scenario: TICKETS-TC-0026: A retired Type accepts no new Ticket.

    @feature/ticket-types @TICKET-TYPE-FR-0005 @integration @medium @automated
    Scenario: TICKETS-TC-0027: A color or icon change keeps the rest, and an invalid color changes nothing.

    @feature/ticket-types @TICKET-TYPE-AC-0005 @integration @high @automated
    Scenario: TICKETS-TC-0028: A denied request changes no Type.

  Rule: Templates

    @feature/ticket-types @feature/tickets @TICKET-TEMPLATE-AC-0001 @e2e @high @automated
    Scenario: TICKETS-TC-0029: A new version leaves the old one and its Tickets as they were.

    @feature/ticket-types @TICKET-TEMPLATE-AC-0002 @integration @high @automated
    Scenario: TICKETS-TC-0030: Of two activations from the same version one succeeds.

    @feature/ticket-types @feature/people @TICKET-TEMPLATE-FR-0004 @integration @high @automated
    Scenario: TICKETS-TC-0031: Invalid membership or rules leave every version unchanged.

    @feature/ticket-types @TICKET-TEMPLATE-FR-0004 @integration @high @automated
    Scenario: TICKETS-TC-0032: A denied activation changes no version.

  Rule: Tickets

    @feature/tickets @feature/ticket-types @TICKET-FR-0004 @unit @high @automated
    Scenario: TICKETS-TC-0033: Creating records creator and Template version.

    @feature/tickets @TICKET-AC-0002 @integration @high @automated
    Scenario: TICKETS-TC-0034: Creating against a version that is no longer current creates nothing.

    @feature/tickets @TICKET-FR-0006 @integration @high @automated
    Scenario: TICKETS-TC-0035: An edit changes only what was sent, and clearing removes an optional value.

    @feature/tickets @TICKET-AC-0005 @unit @high @automated
    Scenario: TICKETS-TC-0036: An older Ticket is edited by the rules of its own version.

    @feature/tickets @TICKET-AC-0007 @integration @medium @automated
    Scenario: TICKETS-TC-0037: Saving equal values keeps the update time.

    @feature/tickets @TICKET-FR-0006 @integration @medium @automated
    Scenario: TICKETS-TC-0038: An unknown Ticket reads as not found.

    @feature/tickets @TICKET-FR-0006 @integration @high
    Scenario: TICKETS-TC-0039: Two saves of one Ticket at the same moment give one success and one conflict, never an unexpected error.

    @feature/tickets @TICKET-FR-0006 @integration @high @automated
    Scenario: TICKETS-TC-0040: A Ticket hidden by an access rule reads like a missing one.

    @feature/tickets @TICKET-FR-0006 @integration @high
    Scenario: TICKETS-TC-0041: A Ticket hidden by an access rule cannot be changed by its address.

  Rule: Discussions

    @feature/tickets @feature/audit @TICKET-AC-0008 @integration @high @automated
    Scenario: TICKETS-TC-0042: A comment moves its discussion to the top, counts, and changes neither the Ticket nor its history.

    @feature/tickets @TICKET-FR-0009 @integration @high @automated
    Scenario: TICKETS-TC-0043: Comments sent at the same time are all kept, counted and ordered.

    @feature/tickets @TICKET-FR-0009 @unit @medium @automated
    Scenario: TICKETS-TC-0044: A comment never comes before the one it follows, also when server clocks differ.

    @feature/tickets @TICKET-FR-0008 @TICKET-FR-0009 @unit @high @automated
    Scenario: TICKETS-TC-0045: Texts of exactly the longest length are accepted, and blank or longer ones store nothing.

    @feature/tickets @TICKET-FR-0008 @TICKET-FR-0009 @unit @low
    Scenario: TICKETS-TC-0046: A text of only non-breaking spaces is refused by a direct request, as it is in the form.

    @feature/tickets @feature/audit @feature/general @TICKET-FR-0008 @GENERAL-FR-0001 @integration @high
    Scenario: TICKETS-TC-0047: The longest Vietnamese, Japanese and emoji texts are stored, audited and read back unchanged.

    @feature/tickets @TICKET-AC-0009 @integration @high @automated
    Scenario: TICKETS-TC-0048: Whoever may not view a Ticket cannot list, read, start or comment, and learns nothing.

    @feature/tickets @TICKET-FR-0010 @integration @high @automated
    Scenario: TICKETS-TC-0049: A discussion of another Ticket reads like an unknown one.

    @feature/tickets @TICKET-FR-0010 @integration @high @automated
    Scenario: TICKETS-TC-0050: Adding can be denied while reading stays allowed.

    @feature/tickets @TICKET-FR-0010 @integration @medium @automated
    Scenario: TICKETS-TC-0051: Commenting stays allowed when starting a discussion is denied.

    @feature/tickets @TICKET-FR-0010 @integration @medium @automated
    Scenario: TICKETS-TC-0052: Discussing needs no permission to edit the Ticket.

    @feature/tickets @TICKET-FR-0011 @integration @high @automated
    Scenario: TICKETS-TC-0053: A discussion stays readable without a name after its author was erased.

    @feature/tickets @TICKET-FR-0011 @integration @high
    Scenario: TICKETS-TC-0054: An author sent by the client is ignored.

  Rule: Finding Tickets

    @feature/tickets @feature/search @feature/ticket-types @feature/ticket-fields @TICKET-QUERY-AC-0002 @integration @high @automated
    Scenario: TICKETS-TC-0055: One Field finds Tickets across Types and versions, also when it is archived.

    @feature/tickets @feature/search @TICKET-QUERY-FR-0006 @TICKET-QUERY-AC-0003 @integration @medium @automated
    Scenario: TICKETS-TC-0056: A filter on an option finds Single and Multiple values by the exact key.

    @feature/tickets @feature/search @TICKET-QUERY-AC-0001 @integration @high @automated
    Scenario: TICKETS-TC-0057: Access, scope and filter apply before paging and totals.

    @feature/tickets @feature/search @TICKET-QUERY-FR-0002 @integration @high @automated
    Scenario: TICKETS-TC-0058: [#634] A date can be compared with less and greater than.

    @feature/tickets @feature/search @feature/ticket-fields @TICKET-QUERY-FR-0002 @integration @high
    Scenario: TICKETS-TC-0059: Each of the seven Field types answers every operator and sort direction that the filter offers for it.

    @feature/tickets @feature/search @none @integration @medium @automated
    Scenario: TICKETS-TC-0060: A page of twenty Tickets needs as many queries as a page of one.

  Rule: Comment editing and revisions

    @feature/tickets @TICKET-FR-0013 @integration @high
    Scenario: TICKETS-TC-0061: The author of a comment can edit it, readers see the latest text, and the comment keeps its identity, creation time and place in both orders.

    @feature/tickets @TICKET-FR-0013 @integration @high
    Scenario: TICKETS-TC-0062: Every saved change keeps the original and each later text with its editor and time, and each revision shows what was added and removed against the one before.

    @feature/tickets @TICKET-FR-0013 @integration @medium
    Scenario: TICKETS-TC-0063: Saving an unchanged text, or cancelling, creates no revision and does not mark the comment as edited.

    @feature/tickets @TICKET-FR-0009 @unit @medium
    Scenario: TICKETS-TC-0064: An edit follows the text rules of a new comment: blank and more than 10,000 characters are refused, emoji, Vietnamese and Japanese are counted and kept exactly, and a refused edit changes nothing.

    @feature/tickets @TICKET-FR-0013 @unit @medium
    Scenario: TICKETS-TC-0065: A difference between two revisions never splits a character, also for emoji, Vietnamese with combining marks, Japanese and line breaks.

    @feature/tickets @TICKET-FR-0013 @integration @high @automated
    Scenario: TICKETS-TC-0066: Of two edits made from the same text, on one server or two, the second is refused as out of date and neither text is silently lost.

    @feature/tickets @TICKET-FR-0013 @integration @high
    Scenario: TICKETS-TC-0067: A new text and its revision are stored together or not at all.

    @feature/tickets @TICKET-FR-0013 @integration @high
    Scenario: TICKETS-TC-0068: An edit sent from a page that does not yet know of a deletion is refused, and a deleted comment cannot be edited by any request.

    @feature/tickets @TICKET-FR-0013 @integration @high
    Scenario: TICKETS-TC-0069: A comment that existed before the change is shown with its text and is neither edited nor deleted, and editing it keeps that text as the original revision.

    @feature/tickets @TICKET-FR-0011 @integration @medium
    Scenario: TICKETS-TC-0070: A revision by a User who was erased later stays readable without a name.

  Rule: Comment deletion, restore and purge

    @feature/tickets @TICKET-FR-0015 @integration @high
    Scenario: TICKETS-TC-0071: A deleted comment stays in its place in both orders and in the comment count, with who deleted it and when, and no response gives its text, a part of it or its revisions.

    @feature/tickets @TICKET-FR-0014 @TICKET-AC-0010 @integration @high
    Scenario: TICKETS-TC-0072: Restoring before the deadline brings back the same comment with its latest text, all revisions and its creation time, and adds no comment to the count.

    @feature/tickets @TICKET-FR-0015 @integration @medium
    Scenario: TICKETS-TC-0073: A comment can be deleted and restored repeatedly, and every deletion and restoration stays recorded.

    @feature/tickets @TICKET-FR-0015 @integration @high
    Scenario: TICKETS-TC-0074: Deleting or restoring twice, also at once or from another tab, changes it once and never moves the deadline of the current deletion.

    @feature/tickets @TICKET-FR-0015 @integration @high @automated
    Scenario: TICKETS-TC-0075: Each deletion keeps the retention days of that moment: a later change of the setting moves no existing deadline, and a deletion after a restore takes the new value.

    @feature/tickets @TICKET-FR-0015 @unit @high
    Scenario: TICKETS-TC-0076: Restore is accepted just before the deadline and refused at and after it, also when the purge has not run.

    @feature/tickets @TICKET-FR-0015 @TICKET-AC-0011 @integration @high
    Scenario: TICKETS-TC-0077: After the deadline the purge removes the text and every revision for good and keeps the comment, its discussion, author, creation time, deletion, purge time and place; raising the retention brings nothing back.

    @feature/tickets @TICKET-FR-0015 @integration @high
    Scenario: TICKETS-TC-0078: The purge can run again, on several servers and after a failure or a long stop without harm, takes every expired comment and touches no other.

    @feature/tickets @feature/audit @TICKET-FR-0015 @integration @high
    Scenario: TICKETS-TC-0079: A restore and a purge at the same moment leave either the whole comment or the purged tombstone, never a restored comment without text or history.

    @feature/tickets @TICKET-FR-0015 @integration @high
    Scenario: TICKETS-TC-0080: The purge runs on schedule in an installed system without anybody starting it.

    @feature/tickets @feature/audit @TICKET-FR-0015 @integration @high
    Scenario: TICKETS-TC-0081: Once purged, a comment text is in no place the application keeps it, including audit events and the ACL log.

    @feature/tickets @TICKET-FR-0015 @unit @medium @automated
    Scenario: TICKETS-TC-0082: A comment whose purge fails does not keep the other expired comments from being purged.

  Rule: Who may change comments

    @feature/tickets @feature/access @TICKET-FR-0014 @integration @high
    Scenario: TICKETS-TC-0083: The author and a User who was granted the action can edit, delete, restore and read revisions; anybody else is refused by direct request and nothing changes.

    @feature/tickets @feature/access @feature/people @TICKET-FR-0014 @integration @high
    Scenario: TICKETS-TC-0084: The System Operator Role alone lets nobody change the comment of another person.

    @feature/tickets @feature/access @TICKET-FR-0010 @integration @high
    Scenario: TICKETS-TC-0085: An author who may no longer view the Ticket, or whom a Statement denies, can neither change the comment nor read its revisions.

    @feature/tickets @feature/access @TICKET-FR-0010 @integration @high
    Scenario: TICKETS-TC-0086: A comment addressed through another discussion or Ticket reads like an unknown one for edit, delete, restore and revisions.

    @feature/tickets @feature/access @AUTHORIZATION-FR-0012 @integration @medium
    Scenario: TICKETS-TC-0087: The ACL log explains an allowed or refused change of a comment with the values of that comment, never with those of a Ticket or none.

  Rule: Order of discussions and comments

    @feature/tickets @TICKET-FR-0012 @integration @high
    Scenario: TICKETS-TC-0088: Comments can be read oldest or newest first by creation time, edits, deletions and restores move none, and pages together hold each comment exactly once, also when times are equal.

    @feature/tickets @TICKET-FR-0012 @integration @high
    Scenario: TICKETS-TC-0089: Discussions can be read newest or oldest first by creation time, and pages together hold each discussion exactly once, also when times are equal.

    @feature/tickets @TICKET-FR-0012 @integration @high
    Scenario: TICKETS-TC-0090: The two saved orders are kept for each User alone, have the specified default until one is chosen, and saving one changes neither the other nor language, color or time zone, also at the same moment.

    @feature/tickets @TICKET-FR-0012 @integration @medium
    Scenario: TICKETS-TC-0091: Erasing a User removes their saved orders.

  Rule: Comment retention setting

    @feature/tickets @TICKET-FR-0015 @integration @high
    Scenario: TICKETS-TC-0092: A new and an upgraded installation keep deleted comments 7 days, and running the migration again or restarting keeps a changed value.

    @feature/tickets @TICKET-FR-0015 @integration @high
    Scenario: TICKETS-TC-0093: Only a System Operator can read and change the comment retention; an ordinary User is refused by direct request.

    @feature/tickets @TICKET-FR-0015 @unit @medium
    Scenario: TICKETS-TC-0094: Zero, negative, fractional, empty and non-numeric retention is refused and the value stays.

    @feature/tickets @TICKET-FR-0015 @integration @high
    Scenario: TICKETS-TC-0095: Changing the comment retention leaves User retention as it was, and the other way round.

    @feature/tickets @TICKET-FR-0015 @integration @medium
    Scenario: TICKETS-TC-0096: A change of the comment retention records the old and new value, who made it and when.

    @feature/tickets @TICKET-FR-0015 @integration @medium
    Scenario: TICKETS-TC-0097: Two changes of the comment retention at the same moment each record the value that they really replaced.

  Rule: Reserved Field keys

    @feature/ticket-fields @feature/tickets @feature/search @TICKET-FIELD-FR-0004 @unit @medium @automated
    Scenario: TICKETS-TC-0098: Common Ticket attributes and expression words cannot be registered as custom Field keys.
      Given a custom Field key is a common Ticket attribute or expression word
      When the Field is registered
      Then registration is rejected
