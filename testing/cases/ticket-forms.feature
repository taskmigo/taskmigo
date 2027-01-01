Feature: Ticket forms
  Requirements: docs/product/ticket-screens.md.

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

    @feature/tickets @feature/ticket-fields @TICKET-UI-0002 @browser:touch @medium
    Scenario: TICKET-FORMS-TC-0001: With touch, options of a Multiple ENUM are chosen and removed with taps, each in a target of at least 44 pixels, and only the remaining ones are sent.

    @feature/tickets @feature/general @TICKET-UI-0002 @TICKET-UI-0004 @browser:touch @medium @automated
    Scenario: TICKET-FORMS-TC-0002: On a phone, the forms of a new and of an edited Ticket show every field and action without scrolling sideways, also with long labels and options and a date-time that occurs twice.

  Rule: Description editor

    @feature/tickets @TICKET-UI-0002 @browser:fine @high @automated
    Scenario: TICKET-SCREENS-TC-0021: Switching modes keeps the source byte for byte.

    @feature/tickets @TICKET-UI-0002 @browser:fine @medium @automated
    Scenario: TICKET-SCREENS-TC-0022: Tables are created, pasted and edited with the keyboard.

    @feature/tickets @TICKET-UI-0002 @unit @high @automated
    Scenario: TICKET-SCREENS-TC-0023: Unsupported Markdown stays in source mode.

    @feature/tickets @TICKET-UI-0002 @browser:fine @high
    Scenario: TICKET-SCREENS-TC-0024: Typing Vietnamese or Japanese with an input method keeps every character and does not open a command menu.

    @feature/tickets @TICKET-UI-0002 @browser:fine @medium @automated
    Scenario: TICKET-FORMS-TC-0003: A slash in an empty paragraph offers the block commands, which further letters filter and the arrow keys and Enter choose.

    @feature/tickets @TICKET-UI-0002 @browser:touch @high @automated
    Scenario: TICKET-FORMS-TC-0004: With touch, tapping a command after a slash turns the paragraph into its block, and the focus stays in the editor so that typing goes on.

    @feature/tickets @TICKET-UI-0002 @browser:fine @medium @automated
    Scenario: TICKET-FORMS-TC-0005: Selected text on a wide screen offers formatting and Block commands beside it, and both change the Markdown source.

    @feature/tickets @TICKET-UI-0002 @browser:touch @medium @automated
    Scenario: TICKET-FORMS-TC-0006: Selected text on a narrow screen offers formatting and Block commands inside the window without covering the selection, and both change the Markdown source.

    @feature/tickets @TICKET-UI-0002 @browser:touch @medium @automated
    Scenario: TICKET-FORMS-TC-0007: With touch, tapping a column count and a row count inserts a table, and Table actions insert, align and delete its rows and columns with taps.

    @feature/tickets @TICKET-UI-0002 @browser:touch @medium @automated
    Scenario: TICKET-FORMS-TC-0008: On a phone, a wide table scrolls sideways inside the editor up to its last column, and the page does not.

    @feature/tickets @TICKET-UI-0002 @browser:touch @medium @automated
    Scenario: TICKET-FORMS-TC-0009: On a phone, the icons for Visual and Markdown keep their names, and they stay in view and work while a long Description is scrolled.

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
