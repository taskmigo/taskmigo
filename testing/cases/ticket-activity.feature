Feature: Ticket history and discussions
  Requirements: docs/product/ticket-screens.md.

  Rule: Ticket history

    @feature/tickets @feature/general @TICKET-UI-0005 @GENERAL-FR-0004 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0082: Event times and date-time values are in the account's time zone, and a date stays.

    @feature/tickets @TICKET-UI-0005 @unit @medium @automated
    Scenario: TICKET-SCREENS-TC-0083: Missing, empty, zero and false read differently.

    @feature/tickets @TICKET-UI-0005 @unit @low @automated
    Scenario: TICKET-SCREENS-TC-0084: Long text shows a diff, and text that is too large shows both values.

    @feature/tickets @TICKET-UI-0005 @browser:fine @medium
    Scenario: TICKET-SCREENS-TC-0085: Changing the page closes the open event, and empty, denied and failed read differently.

    @feature/tickets @TICKET-UI-0005 @browser:fine @medium @automated
    Scenario: TICKET-ACTIVITY-TC-0001: Opening an event shows its changes below it and closes the event that was open.

    @feature/tickets @TICKET-UI-0005 @browser:touch @medium @automated
    Scenario: TICKET-ACTIVITY-TC-0002: With touch, tapping the folded unchanged lines of a long text reveals them, and the complete values open with a tap.

    @feature/tickets @TICKET-UI-0005 @browser:touch @medium @automated
    Scenario: TICKET-ACTIVITY-TC-0003: On a phone, the history does not scroll sideways, also with long values, a diff with long lines and many pages, and its page controls stay in the window.

  Rule: Ticket discussions

    @feature/tickets @TICKET-UI-0006 @browser:fine @high @automated
    Scenario: TICKET-SCREENS-TC-0086: A new discussion opens after it is created, and a refused one keeps its text and says why.

    @feature/tickets @TICKET-FR-0008 @TICKET-FR-0009 @e2e @high @automated
    Scenario: TICKET-SCREENS-TC-0087: A discussion and its comment are there after a reload.

    @feature/tickets @TICKET-UI-0006 @browser:fine @high @automated
    Scenario: TICKET-SCREENS-TC-0088: A new comment is shown on its page, and a refused one keeps its text.

    @feature/tickets @TICKET-UI-0006 @browser:fine @high @automated
    Scenario: TICKET-SCREENS-TC-0089: An unsent comment survives tabs and views and is dropped only when confirmed.

    @feature/tickets @TICKET-UI-0006 @browser:fine @high @automated
    Scenario: TICKET-SCREENS-TC-0090: An unsent discussion survives editing the Ticket, and leaving the page asks.

    @feature/tickets @TICKET-UI-0006 @browser:fine @high @automated
    Scenario: TICKET-SCREENS-TC-0091: A text that is being sent cannot be sent again after leaving and coming back.

    @feature/tickets @TICKET-UI-0006 @browser:fine @high @automated
    Scenario: TICKET-SCREENS-TC-0092: A double click on the button that sends a text sends it once.

    @feature/tickets @TICKET-UI-0006 @browser:fine @high @automated
    Scenario: TICKET-SCREENS-TC-0093: A late answer leaves a text alone that was entered meanwhile.

    @feature/tickets @TICKET-UI-0006 @browser:fine @high @automated
    Scenario: TICKET-SCREENS-TC-0094: A comment refused after the user left and came back says why.

    @feature/tickets @TICKET-UI-0006 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0095: A comment confirmed after the user left and came back is shown on its page.

    @feature/tickets @TICKET-UI-0006 @browser:fine @medium
    Scenario: TICKET-SCREENS-TC-0096: A confirmed comment is shown when somebody else comments right after it, and when the discussion cannot be loaded again.

    @feature/tickets @TICKET-UI-0006 @browser:fine @low
    Scenario: TICKET-SCREENS-TC-0097: A comment confirmed while the list is shown updates its count and order there.

    @feature/tickets @TICKET-UI-0006 @browser:fine @high @automated
    Scenario: TICKET-SCREENS-TC-0098: A discussion confirmed after the user edited the Ticket opens, and no sent text stays in the form.

    @feature/tickets @TICKET-UI-0006 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0099: A blank description and a too long title or comment name the field, or the limit, before anything is sent.

    @feature/tickets @TICKET-UI-0006 @browser:fine @low
    Scenario: TICKET-SCREENS-TC-0100: A blank title, a blank comment and a too long description do the same.

    @feature/tickets @TICKET-UI-0006 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0101: The list and the comments show 20 per page, and the next page can be reached.

    @feature/tickets @TICKET-UI-0006 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0102: The list tells failed from denied, and a retry loads it.

    @feature/tickets @TICKET-UI-0006 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0103: Comments that may not be read say so.

    @feature/tickets @TICKET-UI-0006 @WORKSPACE-UI-0007 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0104: When a comment is confirmed while the question about unsaved changes is open, the focus stays in the question.

    @feature/tickets @TICKET-UI-0006 @WORKSPACE-UI-0007 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0105: When a discussion is confirmed while the question about unsaved changes is open, the focus stays in the question.

    @feature/tickets @TICKET-UI-0006 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0106: After a discarded draft, the focus is on the heading of the list or on Write a comment.

    @feature/tickets @TICKET-UI-0006 @browser:fine @medium
    Scenario: TICKET-SCREENS-TC-0107: An open discussion tells failed from denied, and comments that failed to load offer a retry.

    @feature/tickets @feature/general @TICKET-UI-0006 @GENERAL-FR-0004 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0108: The last activity in the list, the start of a discussion and each comment show their time in the account's time zone with its offset.

    @feature/tickets @TICKET-UI-0006 @browser:touch @medium @automated
    Scenario: TICKET-ACTIVITY-TC-0004: On a compact screen, New discussion shows only its icon, keeps its name for assistive technology and opens the form with a tap.

    @feature/tickets @TICKET-UI-0006 @browser:touch @medium
    Scenario: TICKET-ACTIVITY-TC-0005: On a phone, the list, the form and an open discussion with long names, titles and comments do not scroll sideways, and each action is at least 44 pixels high and wide.

  Rule: Comment editing, deletion and ordering on screen

    @feature/tickets @TICKET-FR-0013 @TICKET-FR-0014 @e2e @high
    Scenario: TICKET-SCREENS-TC-0153: A User edits a comment, sees it marked as edited, reads the difference, deletes it, sees the tombstone and restores it, and all of it is there after a reload.

    @feature/tickets @feature/audit @TICKET-UI-0007 @browser:fine @high
    Scenario: TICKET-SCREENS-TC-0154: Edit, Delete, Restore and revision history are offered only to those who may use them on that comment.

    @feature/tickets @TICKET-UI-0007 @browser:fine @high @automated
    Scenario: TICKET-SCREENS-TC-0155: A refused save of an edit keeps the entered text and says that it was not saved.

    @feature/tickets @TICKET-UI-0006 @browser:fine @high
    Scenario: TICKET-SCREENS-TC-0156: A failed or out-of-date edit keeps the entered text and says why, and an edit is sent once, also after leaving and coming back.

    @feature/tickets @TICKET-UI-0006 @browser:fine @high
    Scenario: TICKET-SCREENS-TC-0157: An unsent edit survives tabs, views and editing the Ticket, and cancelling or leaving the page asks before it is lost.

    @feature/tickets @TICKET-UI-0007 @browser:fine @high @automated
    Scenario: TICKET-SCREENS-TC-0158: Delete asks for confirmation, a cancelled delete sends nothing, and a confirmed one shows the tombstone without the text until it is restored.

    @feature/tickets @TICKET-UI-0007 @browser:fine @high
    Scenario: TICKET-SCREENS-TC-0159: A refused or failed delete or restore leaves the comment as it was and says so.

    @feature/tickets @feature/audit @TICKET-FR-0014 @browser:fine @high
    Scenario: TICKET-SCREENS-TC-0160: After a delete the text and its revisions are gone from the screen, also from an open history, after changing order or page and after coming back.

    @feature/tickets @TICKET-FR-0015 @browser:fine @high
    Scenario: TICKET-SCREENS-TC-0161: A tombstone past its deadline offers no Restore, and a Restore pressed on a page opened earlier is explained and leaves the tombstone.

    @feature/tickets @feature/audit @feature/general @TICKET-UI-0007 @GENERAL-FR-0004 @browser:fine @medium
    Scenario: TICKET-SCREENS-TC-0162: The edited mark has a name for assistive technology, works with the keyboard, shows the last edit time in the account's time zone, and history returns the focus to it.

    @feature/tickets @feature/audit @feature/general @GENERAL-FR-0002 @unit @low
    Scenario: TICKET-SCREENS-TC-0163: Tombstone, edit and history texts appear in every interface language.

    @feature/tickets @feature/audit @TICKET-UI-0007 @browser:fine @high
    Scenario: TICKET-SCREENS-TC-0164: Revision history shows Markdown and HTML in a comment safely, without running or loading anything from it.

    @feature/tickets @TICKET-FR-0012 @browser:fine @high @automated
    Scenario: TICKET-SCREENS-TC-0165: A temporary comment order reorders across all pages, saves nothing to the account and is gone when the discussion is opened again.

    @feature/tickets @TICKET-FR-0012 @browser:fine @high
    Scenario: TICKET-SCREENS-TC-0166: The order controls of the list and of a discussion start from a saved oldest first, the list reorders across all pages at once, and neither writes to the address or the browser.

    @feature/tickets @TICKET-FR-0012 @browser:fine @medium
    Scenario: TICKET-SCREENS-TC-0167: A temporary order is gone after a reload, after leaving the Ticket and, for comments, after switching discussions, and the two controls never affect each other.

    @feature/tickets @TICKET-UI-0007 @browser:fine @high @automated
    Scenario: TICKET-SCREENS-TC-0168: A save refused because somebody deleted the comment meanwhile keeps the entered text readable and says why.

    @feature/tickets @TICKET-UI-0007 @browser:fine @high
    Scenario: TICKET-SCREENS-TC-0169: When the comment changed after editing began, its current text is shown before a save can replace it.

    @feature/tickets @TICKET-FR-0015 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0170: The retention field in Settings does not send an invalid number, saves a valid one, and is absent for whoever may not read it.

    @feature/tickets @TICKET-UI-0006 @browser:fine @high
    Scenario: TICKET-SCREENS-TC-0171: With newest first, a confirmed comment is shown on the page that holds it, and an unsent text survives a change of order.

    @feature/tickets @feature/audit @TICKET-UI-0007 @browser:touch @medium @automated
    Scenario: TICKET-ACTIVITY-TC-0006: With touch, Edit, Delete, Restore and the edited mark of a comment are visible without hover, and each works with one tap.

    @feature/tickets @feature/audit @TICKET-UI-0007 @browser:touch @medium @automated
    Scenario: TICKET-ACTIVITY-TC-0007: On a phone, the revision history of a comment can be scrolled to its oldest revision, does not scroll sideways and closes with a tap.
