Feature: Discussions and comments
  Requirements: docs/product/tickets.md.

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
