Feature: Ticket screens
  Requirements: docs/product/ticket-screens.md.

  Rule: Ticket list

    @feature/tickets @TICKET-UI-0001 @visual @medium @automated
    Scenario: TICKET-SCREENS-TC-0001: The list tells populated, empty and failed apart, in both themes and on small screens.

    @feature/tickets @feature/search @TICKET-UI-0001 @e2e @high @automated
    Scenario: TICKET-SCREENS-TC-0002: Basic and Expression do not mix, and Apply needs a valid expression.

    @feature/tickets @TICKET-UI-0001 @browser:fine @high @automated
    Scenario: TICKET-SCREENS-TC-0003: A search that the server refuses keeps the applied results and the draft.

    @feature/tickets @feature/search @TICKET-UI-0001 @browser:fine @high @automated
    Scenario: TICKET-SCREENS-TC-0004: A late answer to an earlier filter does not replace the newer result.

    @feature/tickets @feature/search @TICKET-UI-0001 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0174: Clear filters also removes an applied expression, and the whole list returns.

    @feature/tickets @feature/search @TICKET-UI-0001 @browser:fine @medium
    Scenario: TICKET-SCREENS-TC-0005: A later page that became empty offers Previous and First page, and keeps the filter.

    @feature/tickets @feature/ticket-types @TICKET-UI-0001 @browser:fine @medium
    Scenario: TICKET-SCREENS-TC-0006: When Ticket Types cannot be loaded, the list says so and stays readable.

    @feature/tickets @feature/general @TICKET-UI-0001 @GENERAL-FR-0004 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0007: Updated shows the day of the account's time zone.

    @feature/tickets @feature/general @TICKET-UI-0001 @GENERAL-FR-0004 @browser:touch @medium @automated
    Scenario: TICKET-SCREENS-TC-0008: On a compact screen, Updated shows the same day.

    @feature/tickets @TICKET-UI-0001 @browser:fine @low
    Scenario: TICKET-SCREENS-TC-0009: Column choices of one User do not appear for the next User of the same browser.

  Rule: Create a Ticket

    @feature/tickets @smoke @TICKET-UI-0002 @e2e @high @automated
    Scenario: TICKET-SCREENS-TC-0010: The form creates a Ticket and returns to the list.

    @feature/tickets @TICKET-AC-0001 @browser:fine @high @automated
    Scenario: TICKET-SCREENS-TC-0011: A failure keeps the input, and a retry creates one Ticket.

    @feature/tickets @TICKET-UI-0002 @e2e @high @automated
    Scenario: TICKET-SCREENS-TC-0012: A Ticket whose answer was lost is not shown as created, and is found after a reload.

    @feature/tickets @TICKET-UI-0002 @browser:fine @high @automated
    Scenario: TICKET-SCREENS-TC-0013: A double click creates one Ticket.

    @feature/tickets @feature/ticket-types @TICKET-AC-0002 @e2e @high @automated
    Scenario: TICKET-SCREENS-TC-0014: A form whose Template was replaced fails and keeps its input.

    @feature/tickets @feature/ticket-types @TICKET-UI-0002 @browser:fine @high @automated
    Scenario: TICKET-SCREENS-TC-0015: Changing the Type clears the values of the earlier Type, and none of them is sent.

    @feature/tickets @feature/ticket-types @TICKET-UI-0002 @browser:fine @high @automated
    Scenario: TICKET-SCREENS-TC-0016: Choosing the Type that is already chosen keeps every entered value.

    @feature/tickets @feature/ticket-fields @TICKET-UI-0002 @TICKET-FIELD-FR-0009 @browser:fine @high @automated
    Scenario: TICKET-SCREENS-TC-0017: Zero, No and several options are sent as entered, and empty fields are left out.

    @feature/tickets @feature/ticket-fields @feature/ticket-types @TICKET-FIELD-BR-0002 @TICKET-UI-0002 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0018: A value that the Template refuses is explained before anything is sent, and the message goes when the value changes.

    @feature/tickets @TICKET-UI-0002 @browser:fine @high @automated
    Scenario: TICKET-SCREENS-TC-0019: After a Ticket is created, another click before the list opens sends nothing.

    @feature/tickets @feature/ticket-types @TICKET-UI-0002 @browser:fine @medium
    Scenario: TICKET-SCREENS-TC-0020: Failed Types offer a retry, and no eligible Type is said to be none.

  Rule: Description editor

    @feature/tickets @TICKET-UI-0002 @browser:fine @high @automated
    Scenario: TICKET-SCREENS-TC-0021: Switching modes keeps the source byte for byte.

    @feature/tickets @TICKET-UI-0002 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0022: Tables are created, pasted and edited with the keyboard.

    @feature/tickets @TICKET-UI-0002 @unit @high @automated
    Scenario: TICKET-SCREENS-TC-0023: Unsupported Markdown stays in source mode.

    @feature/tickets @TICKET-UI-0002 @browser:fine @high
    Scenario: TICKET-SCREENS-TC-0024: Typing Vietnamese or Japanese with an input method keeps every character and does not open a command menu.

  Rule: Ticket detail

    @feature/tickets @TICKET-UI-0003 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0025: The breadcrumb shows a skeleton, then the title.

    @feature/tickets @TICKET-UI-0003 @browser:fine @low @automated
    Scenario: TICKET-SCREENS-TC-0175: While a title is being edited, the breadcrumb keeps the saved title.

    @feature/tickets @TICKET-UI-0003 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0026: A failed read offers a retry.

    @feature/tickets @TICKET-UI-0003 @browser:fine @high @automated
    Scenario: TICKET-SCREENS-TC-0027: Raw HTML, unsafe links and images do nothing by themselves.

    @feature/tickets @TICKET-UI-0003 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0028: [#628] Task checkboxes have a name for screen readers.

    @feature/tickets @TICKET-UI-0003 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0029: A code block colors the keywords of its language, also when they are in capitals such as SQL `SELECT`, in the oldest supported Firefox.

    @feature/tickets @TICKET-UI-0003 @browser:fine @low
    Scenario: TICKET-SCREENS-TC-0030: Keywords of other languages that ignore case, such as PHP, PowerShell and HTML, have the same colors in capitals and in small letters.

    @feature/tickets @feature/ticket-types @TICKET-TEMPLATE-AC-0003 @unit @high @automated
    Scenario: TICKET-SCREENS-TC-0031: An older Ticket shows its own fields, labels and values.

    @feature/tickets @feature/general @TICKET-UI-0003 @GENERAL-FR-0004 @browser:fine @high @automated
    Scenario: TICKET-SCREENS-TC-0032: A date-time shows in the account's time zone with its offset, with seconds only when it has some, and a date never changes.

  Rule: Edit a Ticket

    @feature/tickets @TICKET-AC-0004 @browser:fine @high @automated
    Scenario: TICKET-SCREENS-TC-0033: Cancel changes nothing, and a refused save keeps the input.

    @feature/tickets @feature/ticket-types @TICKET-TEMPLATE-AC-0004 @e2e @high @automated
    Scenario: TICKET-SCREENS-TC-0034: An edit of an older Ticket keeps its version and untouched values.

    @feature/tickets @TICKET-UI-0004 @e2e @high @automated
    Scenario: TICKET-SCREENS-TC-0035: After a save, title and breadcrumb show the new values.

    @feature/tickets @feature/ticket-fields @TICKET-UI-0004 @TICKET-FIELD-FR-0009 @browser:fine @high @automated
    Scenario: TICKET-SCREENS-TC-0036: An edit sends each kind of field with its type, only where it changed, and clears what was emptied.

    @feature/tickets @TICKET-UI-0004 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0037: Saving an unchanged Ticket returns to the detail and sends nothing.

    @feature/tickets @TICKET-UI-0004 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0038: A refused edit can be sent again without another change.

    @feature/tickets @TICKET-UI-0004 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0039: A double click on Save changes saves a Ticket once.

    @feature/tickets @TICKET-UI-0004 @browser:fine @high @automated
    Scenario: TICKET-SCREENS-TC-0040: An edit that follows a save at once sends no value that the user left alone, so the first save stays.

    @feature/tickets @TICKET-UI-0004 @browser:fine @high @automated
    Scenario: TICKET-SCREENS-TC-0041: Edit ticket waits until the saved Ticket is loaded, and the form then shows the values just saved, so that adding to a text again keeps the first addition.

    @feature/tickets @TICKET-UI-0004 @browser:fine @high @automated
    Scenario: TICKET-SCREENS-TC-0042: The same holds when the browser reports no connection between the save and the reload of the Ticket: a second edit does not undo the first one.

    @feature/tickets @TICKET-UI-0004 @TICKET-UI-0003 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0043: When the saved Ticket cannot be loaded again, the page says so with a retry, and no form opens with the values from before the save.

    @feature/tickets @TICKET-UI-0004 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0044: A stored text with line breaks in a one-line field is no change, so saving does not rewrite it.

    @feature/tickets @feature/audit @TICKET-UI-0005 @browser:fine @medium
    Scenario: TICKET-SCREENS-TC-0045: After a save, the history shows the new event without a reload.

  Rule: Date and time in the Ticket form

    @feature/tickets @feature/general @TICKET-UI-0002 @GENERAL-FR-0005 @browser:fine @high @automated
    Scenario: TICKET-SCREENS-TC-0046: A date and time in a new Ticket is read in the account's time zone, whatever the device says.

    @feature/tickets @feature/general @TICKET-UI-0004 @GENERAL-FR-0005 @browser:fine @high @automated
    Scenario: TICKET-SCREENS-TC-0047: In an account without a time zone, or with UTC, it is read in UTC.

    @feature/tickets @feature/general @TICKET-UI-0002 @TICKET-UI-0004 @GENERAL-FR-0005 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0048: The field names the time zone and shows the offset of the entered value, which follows when the date moves across a clock change.

    @feature/tickets @feature/general @TICKET-UI-0002 @TICKET-UI-0004 @GENERAL-FR-0005 @browser:fine @low @automated
    Scenario: TICKET-SCREENS-TC-0049: A DATE field shows neither a time zone nor an offset.

    @feature/tickets @feature/general @TICKET-UI-0002 @TICKET-UI-0004 @GENERAL-FR-0005 @GENERAL-AC-0010 @browser:fine @high @automated
    Scenario: TICKET-SCREENS-TC-0050: A time that does not exist is explained at the field and not saved, and can be corrected.

    @feature/tickets @feature/general @TICKET-UI-0002 @TICKET-UI-0004 @GENERAL-FR-0005 @GENERAL-AC-0011 @browser:fine @high @automated
    Scenario: TICKET-SCREENS-TC-0051: A repeated time is not submitted until one offset is chosen, and each offset saves its own moment.

    @feature/tickets @feature/general @TICKET-UI-0002 @TICKET-UI-0004 @GENERAL-FR-0005 @browser:fine @high @automated
    Scenario: TICKET-SCREENS-TC-0052: An offset chosen for a repeated time is not used for another date or time that occurs once.

    @feature/tickets @feature/general @TICKET-UI-0002 @TICKET-UI-0004 @GENERAL-FR-0005 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0053: A chosen offset stays for another time of that day that occurs twice, also after a time in between that occurs once.

    @feature/tickets @feature/general @TICKET-UI-0004 @TICKET-FR-0006 @GENERAL-FR-0005 @browser:fine @high @automated
    Scenario: TICKET-SCREENS-TC-0054: Editing a stored repeated time shows its own offset as chosen, and choosing the other one saves it although the date and time read the same.

    @feature/tickets @feature/general @TICKET-UI-0004 @TICKET-FR-0006 @GENERAL-FR-0005 @browser:fine @high @automated
    Scenario: TICKET-SCREENS-TC-0055: Opening and saving a Ticket unchanged sends no date-time, also for (UTC+05:45), a repeated time, seconds and fractions of a second, and after a value was changed and typed back.

    @feature/tickets @TICKET-FR-0006 @integration @medium @automated
    Scenario: TICKET-SCREENS-TC-0056: A date-time that is the same moment in another spelling does not change the update time.

    @feature/tickets @feature/audit @TICKET-FR-0006 @e2e @medium @automated
    Scenario: TICKET-SCREENS-TC-0057: Such a date-time adds nothing to the history of the Ticket.

    @feature/tickets @feature/general @TICKET-UI-0002 @TICKET-UI-0004 @GENERAL-FR-0005 @GENERAL-AC-0012 @browser:fine @high @automated
    Scenario: TICKET-SCREENS-TC-0058: An open form keeps its time zone, its label and the meaning of what was typed when the time zone changes in Account.

    @feature/tickets @feature/general @TICKET-UI-0004 @GENERAL-FR-0005 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0059: After such a form is saved, the Ticket shows the same moment in the new time zone, and the next form uses the new one.

    @feature/tickets @feature/general @TICKET-UI-0002 @GENERAL-FR-0005 @browser:fine @high @automated
    Scenario: TICKET-SCREENS-TC-0060: While the time zone loads, no date-time can be entered in UTC by mistake, and what was typed in other fields stays when it arrives.

    @feature/tickets @feature/general @TICKET-UI-0004 @GENERAL-FR-0005 @browser:fine @high @automated
    Scenario: TICKET-SCREENS-TC-0061: When the time zone cannot be read, date-time fields are locked with the reason, a changed title or DATE is saved, and no date-time changes.

    @feature/tickets @feature/general @TICKET-UI-0002 @TICKET-UI-0004 @GENERAL-FR-0005 @browser:fine @high @automated
    Scenario: TICKET-SCREENS-TC-0062: A retry that reads the time zone unlocks the date-time fields in that time zone, not in UTC, and keeps everything that was typed.

    @feature/tickets @feature/general @TICKET-UI-0002 @GENERAL-FR-0005 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0063: While the time zone cannot be read, a new Ticket that needs a date-time is refused with the reason, and one that does not need it is created.

    @feature/tickets @feature/general @TICKET-UI-0002 @TICKET-UI-0004 @GENERAL-FR-0005 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0064: The minimum and maximum of a date-time can be read in the form in the reader's own time zone, each with the offset of its own date.

    @feature/tickets @feature/ticket-fields @feature/general @TICKET-UI-0002 @TICKET-UI-0004 @GENERAL-FR-0005 @TICKET-FIELD-BR-0002 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0065: A date-time outside its limits is refused with the limit in the time zone of the form, and the limit itself is accepted.

    @feature/tickets @feature/ticket-fields @feature/general @TICKET-UI-0002 @TICKET-FIELD-BR-0002 @GENERAL-FR-0005 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0066: In a repeated hour, limits compare moments and not clock times: the valid one of the two times is accepted and the other is refused.

    @feature/tickets @feature/general @TICKET-UI-0004 @TICKET-FR-0006 @GENERAL-FR-0005 @browser:fine @high @automated
    Scenario: TICKET-SCREENS-TC-0067: A date without a time is refused and never saved as empty, and only clearing the whole value removes it from the Ticket.

    @feature/tickets @feature/general @TICKET-UI-0002 @TICKET-UI-0004 @GENERAL-FR-0005 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0068: After a failed save, the date-time and the chosen offset are still there, and saving again sends the same moment.

    @feature/tickets @feature/general @WORKSPACE-UI-0007 @TICKET-UI-0002 @TICKET-UI-0004 @GENERAL-FR-0005 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0069: An empty form or a changed time zone does not count as unsaved, and an unfinished date-time or another offset does.

    @feature/tickets @feature/general @TICKET-UI-0002 @GENERAL-FR-0005 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0070: Typing a date and a time that occurs twice key by key keeps every key in each supported browser.

    @feature/tickets @feature/ticket-fields @feature/general @TICKET-UI-0004 @TICKET-FIELD-UI-0001 @GENERAL-FR-0005 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0071: Typing or stepping the seconds of a stored time changes only the seconds, also when they pass through zero.

    @feature/tickets @feature/ticket-fields @feature/general @TICKET-UI-0004 @TICKET-FIELD-UI-0001 @GENERAL-FR-0005 @browser:fine @medium
    Scenario: TICKET-SCREENS-TC-0072: Clearing one part of a stored date or time, such as the month, and typing it again changes only that part in each supported browser.

    @feature/tickets @feature/general @TICKET-UI-0002 @TICKET-UI-0004 @GENERAL-FR-0005 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0073: A date of which only a part is typed is refused and not taken for no value.

    @feature/tickets @feature/general @TICKET-UI-0004 @GENERAL-FR-0005 @browser:fine @low @automated
    Scenario: TICKET-SCREENS-TC-0074: A stored date-time that is cleared part by part with the keyboard counts as removed at the last part, before the input is left.

    @feature/tickets @feature/general @TICKET-UI-0004 @GENERAL-FR-0005 @browser:fine @low
    Scenario: TICKET-SCREENS-TC-0075: Enter pressed in the input whose last part was just cleared saves the form with the date-time removed, in each supported browser.

    @feature/tickets @feature/general @TICKET-UI-0002 @GENERAL-FR-0005 @browser:fine @low @automated
    Scenario: TICKET-SCREENS-TC-0076: A date-time after the end of the year 9999 in UTC is explained and not sent; the last minute before it is.

    @feature/tickets @feature/general @TICKET-UI-0002 @TICKET-UI-0004 @GENERAL-FR-0005 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0077: The time zone, limits and explanation are read out with their field.

    @feature/tickets @feature/general @TICKET-UI-0002 @TICKET-UI-0004 @GENERAL-FR-0005 @browser:fine @low @automated
    Scenario: TICKET-SCREENS-TC-0078: The offset of a repeated time can be chosen with the keyboard alone, and the choice is read out with its field.

    @feature/tickets @feature/general @TICKET-UI-0002 @TICKET-UI-0004 @GENERAL-FR-0005 @visual @medium
    Scenario: TICKET-SCREENS-TC-0079: The forms with a date-time, an explanation, a choice of offset and locked fields look as approved, also on a phone.

    @feature/tickets @feature/general @TICKET-UI-0002 @TICKET-UI-0004 @GENERAL-FR-0005 @visual @low
    Scenario: TICKET-SCREENS-TC-0080: The longest time zone name fits beside a date-time on a phone.

    @feature/tickets @feature/general @TICKET-UI-0002 @GENERAL-FR-0004 @GENERAL-FR-0005 @e2e @high @automated
    Scenario: TICKET-SCREENS-TC-0081: After a time zone is chosen in Account, a date-time entered in a Ticket is stored as that moment, reads the same after a reload, and shows the same moment to a User in another time zone.

  Rule: Ticket history

    @feature/tickets @feature/general @TICKET-UI-0005 @GENERAL-FR-0004 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0082: Event times and date-time values are in the account's time zone, and a date stays.

    @feature/tickets @TICKET-UI-0005 @unit @medium @automated
    Scenario: TICKET-SCREENS-TC-0083: Missing, empty, zero and false read differently.

    @feature/tickets @TICKET-UI-0005 @unit @low @automated
    Scenario: TICKET-SCREENS-TC-0084: Long text shows a diff, and text that is too large shows both values.

    @feature/tickets @TICKET-UI-0005 @browser:fine @medium
    Scenario: TICKET-SCREENS-TC-0085: Changing the page closes the open event, and empty, denied and failed read differently.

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

  Rule: Ticket Types

    @feature/ticket-types @TICKET-TYPE-UI-0001 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0109: [#667] [#671] Both administration lists start from their defaults on every visit and log no error.

    @feature/ticket-types @TICKET-TYPE-UI-0001 @browser:fine @high @automated
    Scenario: TICKET-SCREENS-TC-0110: Retiring asks first, and Cancel changes nothing.

    @feature/ticket-types @TICKET-TYPE-UI-0001 @browser:fine @low @automated
    Scenario: TICKET-SCREENS-TC-0111: A wide-gamut color is kept until the manager chooses another.

    @feature/ticket-types @TICKET-TYPE-UI-0001 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0112: Creating needs a key and a name, a refusal keeps both, and the next attempt opens the new Type.

    @feature/ticket-types @feature/ticket-fields @TICKET-TYPE-UI-0001 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0113: A chosen Field that is not usable blocks creation.

    @feature/ticket-types @TICKET-TYPE-UI-0001 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0114: Saving sends only what changed, and Cancel then returns to the values saved last.

    @feature/ticket-types @TICKET-TYPE-UI-0001 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0115: Clicking Confirm retirement twice sends one change, and the page then shows the result of that change.

    @feature/ticket-types @TICKET-TYPE-AC-0001 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0116: Leaving without saving asks first and keeps the stored appearance.

    @feature/ticket-types @TICKET-TYPE-UI-0001 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0117: After the icon is saved, the form still shows that icon.

    @feature/ticket-types @TICKET-TYPE-UI-0001 @browser:fine @low @automated
    Scenario: TICKET-SCREENS-TC-0118: Reset appearance removes the previous save success message.

    @feature/ticket-types @TICKET-TYPE-UI-0001 @browser:fine @medium
    Scenario: TICKET-SCREENS-TC-0172: After the color is saved, the form still shows that color.

    @feature/ticket-types @TICKET-TYPE-UI-0001 @browser:fine @low
    Scenario: TICKET-SCREENS-TC-0173: Choosing another color or icon removes the previous save success message.

    @feature/ticket-types @TICKET-TYPE-UI-0001 @browser:fine @low @automated
    Scenario: TICKET-SCREENS-TC-0176: The badge previews show the chosen color and icon before they are saved.

    @feature/ticket-types @feature/tickets @TICKET-TYPE-UI-0001 @browser:fine @low @automated
    Scenario: TICKET-SCREENS-TC-0177: After a retired Type is active again, the page no longer says that new Tickets cannot use it.

    @feature/ticket-types @TICKET-TYPE-AC-0002 @browser:fine @high @automated
    Scenario: TICKET-SCREENS-TC-0119: A refused change of name or appearance keeps the input and claims no success.

    @feature/ticket-types @TICKET-TYPE-AC-0002 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0120: A refused retirement keeps Retired chosen, claims no success and asks again on the next attempt.

    @feature/ticket-types @TICKET-TYPE-AC-0002 @WORKSPACE-UI-0007 @browser:fine @high @automated
    Scenario: TICKET-SCREENS-TC-0121: Without a network connection, creating or saving a Type says that it failed, keeps the input and lets the user cancel. Nothing is sent later.

    @feature/ticket-types @TICKET-TYPE-UI-0001 @browser:fine @medium
    Scenario: TICKET-SCREENS-TC-0122: Switching between General and Templates keeps unsaved changes.

    @feature/ticket-types @TICKET-TYPE-AC-0005 @browser:fine @medium
    Scenario: TICKET-SCREENS-TC-0123: After a rename, retirement or new color, the list and the Create ticket form show the new state.

  Rule: Fields and Templates

    @feature/ticket-fields @feature/ticket-types @TICKET-FIELD-UI-0001 @e2e @medium @automated
    Scenario: TICKET-SCREENS-TC-0124: Registering, relabeling and archiving work, and a taken key keeps the input.

    @feature/ticket-fields @feature/ticket-types @TICKET-FIELD-UI-0001 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0125: Creating needs a key, a label and a data type, and a refusal keeps them for the next attempt.

    @feature/ticket-fields @feature/ticket-types @TICKET-FIELD-UI-0001 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0126: A refused label keeps the input, and after a save Cancel returns to the label saved last.

    @feature/ticket-fields @feature/ticket-types @TICKET-FIELD-UI-0001 @browser:fine @low @automated
    Scenario: TICKET-SCREENS-TC-0127: An empty English label cannot be saved.

    @feature/ticket-fields @feature/ticket-types @TICKET-FIELD-UI-0001 @browser:fine @low @automated
    Scenario: TICKET-SCREENS-TC-0128: After a Field is created, another click before its page opens sends nothing.

    @feature/ticket-fields @feature/ticket-types @TICKET-FIELD-UI-0001 @e2e @high @automated
    Scenario: TICKET-SCREENS-TC-0129: A stale draft is kept, reviewed against the new version and activated only after a confirmation.

    @feature/ticket-fields @feature/ticket-types @TICKET-FIELD-UI-0001 @e2e @medium @automated
    Scenario: TICKET-SCREENS-TC-0130: An archived member blocks activation until it is removed.

    @feature/ticket-fields @feature/ticket-types @feature/general @TICKET-FIELD-UI-0001 @GENERAL-FR-0004 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0131: A version shows its times and date-time limits in the account's time zone, and a date limit stays.

    @feature/ticket-fields @feature/ticket-types @feature/general @TICKET-FIELD-UI-0001 @GENERAL-FR-0004 @browser:fine @low @automated
    Scenario: TICKET-SCREENS-TC-0132: The list of versions shows the day of the account's time zone.

    @feature/ticket-fields @feature/ticket-types @feature/general @TICKET-FIELD-UI-0001 @GENERAL-FR-0004 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0133: The review before an activation shows date-time limits in the account's time zone, before and after.

    @feature/ticket-fields @feature/ticket-types @feature/general @TICKET-FIELD-UI-0001 @GENERAL-FR-0004 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0134: The comparison with a newer version stays readable while a date-time limit is typed.

    @feature/ticket-fields @feature/ticket-types @TICKET-FIELD-UI-0001 @unit @medium @automated
    Scenario: TICKET-SCREENS-TC-0135: The review lists each changed language, rule and option.

    @feature/ticket-fields @feature/ticket-types @TICKET-FIELD-UI-0001 @browser:fine @high
    Scenario: TICKET-SCREENS-TC-0136: An activation whose answer is lost shows the version that is active now and does not activate twice.

    @feature/ticket-fields @feature/ticket-types @TICKET-FIELD-UI-0001 @browser:fine @medium
    Scenario: TICKET-SCREENS-TC-0137: Archiving with unsaved labels archives only, and a second click sends nothing.

    @feature/ticket-fields @feature/ticket-types @TICKET-FIELD-UI-0002 @browser:fine @medium
    Scenario: TICKET-SCREENS-TC-0138: In Translations, Cancel, Escape and Close drop only the edits of the panel, Done keeps them, and focus returns.

  Rule: Date and time limits in a Template

    @feature/ticket-types @feature/ticket-fields @feature/general @TICKET-FIELD-UI-0001 @GENERAL-FR-0005 @browser:fine @high @automated
    Scenario: TICKET-SCREENS-TC-0139: A manager enters the minimum and maximum of a date-time in the account's time zone, and the new version holds these moments, while a DATE limit stays the date that was entered.

    @feature/ticket-types @feature/ticket-fields @feature/general @TICKET-TYPE-UI-0001 @TICKET-FIELD-UI-0001 @GENERAL-FR-0005 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0140: The first Template of a new Type takes its date-time limits the same way.

    @feature/ticket-types @feature/ticket-fields @feature/general @TICKET-FIELD-UI-0001 @GENERAL-FR-0005 @TICKET-FIELD-BR-0002 @browser:fine @high @automated
    Scenario: TICKET-SCREENS-TC-0141: A new version keeps every date-time limit that was not touched exactly, also with seconds and fractions of a second.

    @feature/ticket-types @feature/ticket-fields @feature/general @TICKET-FIELD-UI-0001 @GENERAL-FR-0005 @browser:fine @high @automated
    Scenario: TICKET-SCREENS-TC-0142: The editor and its review keep one time zone for every limit when the account's time zone changes.

    @feature/ticket-types @feature/ticket-fields @feature/general @TICKET-FIELD-UI-0001 @GENERAL-FR-0005 @browser:fine @low
    Scenario: TICKET-SCREENS-TC-0143: The comparison with a newer version keeps that time zone as well.

    @feature/ticket-types @feature/ticket-fields @feature/general @TICKET-TYPE-UI-0001 @TICKET-FIELD-UI-0001 @GENERAL-FR-0005 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0144: A limit without a time, that does not exist or lacks its offset marks the Field and blocks the review, and is still there after another Field was opened.

    @feature/ticket-types @feature/ticket-fields @feature/general @TICKET-FIELD-UI-0001 @GENERAL-FR-0005 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0145: A limit of which only a part is typed, such as a date without its year, blocks the review after another Field was opened, and does not count as no limit.

    @feature/ticket-types @feature/ticket-fields @feature/general @TICKET-FIELD-UI-0001 @GENERAL-FR-0005 @browser:touch @medium @automated
    Scenario: TICKET-SCREENS-TC-0146: Such a limit also blocks the review when the sheet was closed with Escape.

    @feature/ticket-types @feature/ticket-fields @feature/general @TICKET-FIELD-UI-0001 @GENERAL-FR-0005 @browser:fine @low @automated
    Scenario: TICKET-SCREENS-TC-0147: An unfinished limit says what is missing when its Field is opened again.

    @feature/ticket-types @feature/ticket-fields @feature/general @TICKET-FIELD-UI-0001 @GENERAL-FR-0005 @browser:fine @high @automated
    Scenario: TICKET-SCREENS-TC-0148: When the time zone cannot be read, date-time limits are locked, and a version with other changes keeps them.

    @feature/ticket-types @feature/ticket-fields @feature/general @TICKET-FIELD-UI-0001 @GENERAL-FR-0005 @TICKET-FIELD-BR-0002 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0149: A minimum may equal the maximum but not be later, compared as moments, also inside a repeated hour.

    @feature/ticket-types @feature/ticket-fields @feature/general @TICKET-FIELD-UI-0001 @GENERAL-FR-0005 @unit @medium @automated
    Scenario: TICKET-SCREENS-TC-0150: A date-time limit entered again as the same moment is no change, and its other offset is one.

    @feature/ticket-types @feature/ticket-fields @feature/general @TICKET-FIELD-UI-0001 @GENERAL-FR-0005 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0151: Clearing a date-time limit removes it from the new version, and a date without a time does not.

    @feature/ticket-types @feature/ticket-fields @feature/general @TICKET-FIELD-UI-0001 @GENERAL-FR-0005 @visual @medium
    Scenario: TICKET-SCREENS-TC-0152: The editor with date-time limits looks as approved beside the list and in the sheet on a phone.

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
