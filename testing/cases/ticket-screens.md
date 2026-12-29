# Ticket screens

Requirements: [ticket-screens.md](../../docs/product/ticket-screens.md).

## Ticket list

- [x] TICKET-SCREENS-TC-0001: The list tells populated, empty and failed apart, in both themes and on small screens.\
      `@TICKET-UI-0001` `@visual` `@medium`
- [x] TICKET-SCREENS-TC-0002: Basic and Expression do not mix, and Apply needs a valid expression.\
      `@TICKET-UI-0001` `@e2e` `@high`
- [x] TICKET-SCREENS-TC-0003: A search that the server refuses keeps the applied results and the draft.\
      `@TICKET-UI-0001` `@browser` `@high`
- [x] TICKET-SCREENS-TC-0004: A late answer to an earlier filter does not replace the newer result.\
      `@TICKET-UI-0001` `@browser` `@high`
- [x] TICKET-SCREENS-TC-0174: Clear filters also removes an applied expression, and the whole list returns.\
      `@TICKET-UI-0001` `@browser` `@medium`
- [ ] TICKET-SCREENS-TC-0005: A later page that became empty offers Previous and First page, and keeps the filter.\
      `@TICKET-UI-0001` `@browser` `@medium`
- [ ] TICKET-SCREENS-TC-0006: When Ticket Types cannot be loaded, the list says so and stays readable.\
      `@TICKET-UI-0001` `@browser` `@medium`
- [x] TICKET-SCREENS-TC-0007: Updated shows the day of the account's time zone.\
      `@TICKET-UI-0001` `@GENERAL-FR-0004` `@browser` `@medium`
- [x] TICKET-SCREENS-TC-0008: On a compact screen, Updated shows the same day.\
      `@TICKET-UI-0001` `@GENERAL-FR-0004` `@browser` `@medium`
- [ ] TICKET-SCREENS-TC-0009: Column choices of one User do not appear for the next User of the same browser.\
      `@TICKET-UI-0001` `@browser` `@low`

## Create a Ticket

- [x] TICKET-SCREENS-TC-0010: The form creates a Ticket and returns to the list.\
      `@TICKET-UI-0002` `@e2e` `@high`
- [x] TICKET-SCREENS-TC-0011: A failure keeps the input, and a retry creates one Ticket.\
      `@TICKET-AC-0001` `@browser` `@high`
- [x] TICKET-SCREENS-TC-0012: A Ticket whose answer was lost is not shown as created, and is found after a reload.\
      `@TICKET-UI-0002` `@e2e` `@high`
- [x] TICKET-SCREENS-TC-0013: A double click creates one Ticket.\
      `@TICKET-UI-0002` `@browser` `@high`
- [x] TICKET-SCREENS-TC-0014: A form whose Template was replaced fails and keeps its input.\
      `@TICKET-AC-0002` `@e2e` `@high`
- [x] TICKET-SCREENS-TC-0015: Changing the Type clears the values of the earlier Type, and none of them is sent.\
      `@TICKET-UI-0002` `@browser` `@high`
- [x] TICKET-SCREENS-TC-0016: Choosing the Type that is already chosen keeps every entered value.\
      `@TICKET-UI-0002` `@browser` `@high`
- [x] TICKET-SCREENS-TC-0017: Zero, No and several options are sent as entered, and empty fields are left out.\
      `@TICKET-UI-0002` `@TICKET-FIELD-FR-0009` `@browser` `@high`
- [x] TICKET-SCREENS-TC-0018: A value that the Template refuses is explained before anything is sent, and the message goes when the value changes.\
      `@TICKET-FIELD-BR-0002` `@TICKET-UI-0002` `@browser` `@medium`
- [x] TICKET-SCREENS-TC-0019: After a Ticket is created, another click before the list opens sends nothing.\
      `@TICKET-UI-0002` `@browser` `@high`
- [ ] TICKET-SCREENS-TC-0020: Failed Types offer a retry, and no eligible Type is said to be none.\
      `@TICKET-UI-0002` `@browser` `@medium`

## Description editor

- [x] TICKET-SCREENS-TC-0021: Switching modes keeps the source byte for byte.\
      `@TICKET-UI-0002` `@browser` `@high`
- [x] TICKET-SCREENS-TC-0022: Tables are created, pasted and edited with the keyboard.\
      `@TICKET-UI-0002` `@browser` `@medium`
- [x] TICKET-SCREENS-TC-0023: Unsupported Markdown stays in source mode.\
      `@TICKET-UI-0002` `@unit` `@high`
- [ ] TICKET-SCREENS-TC-0024: Typing Vietnamese or Japanese with an input method keeps every character and does not open a command menu.\
      `@TICKET-UI-0002` `@browser` `@high`

## Ticket detail

- [x] TICKET-SCREENS-TC-0025: The breadcrumb shows a skeleton, then the title.\
      `@TICKET-UI-0003` `@browser` `@medium`
- [x] TICKET-SCREENS-TC-0175: While a title is being edited, the breadcrumb keeps the saved title.\
      `@TICKET-UI-0003` `@browser` `@low`
- [x] TICKET-SCREENS-TC-0026: A failed read offers a retry.\
      `@TICKET-UI-0003` `@browser` `@medium`
- [x] TICKET-SCREENS-TC-0027: Raw HTML, unsafe links and images do nothing by themselves.\
      `@TICKET-UI-0003` `@browser` `@high`
- [x] TICKET-SCREENS-TC-0028: [#628] Task checkboxes have a name for screen readers.\
      `@TICKET-UI-0003` `@browser` `@medium`
- [x] TICKET-SCREENS-TC-0029: A code block colors the keywords of its language, also when they are in capitals such as SQL `SELECT`, in the oldest supported Firefox.\
      `@TICKET-UI-0003` `@browser` `@medium`
- [ ] TICKET-SCREENS-TC-0030: Keywords of other languages that ignore case, such as PHP, PowerShell and HTML, have the same colors in capitals and in small letters.\
      `@TICKET-UI-0003` `@browser` `@low`
- [x] TICKET-SCREENS-TC-0031: An older Ticket shows its own fields, labels and values.\
      `@TICKET-TEMPLATE-AC-0003` `@unit` `@high`
- [x] TICKET-SCREENS-TC-0032: A date-time shows in the account's time zone with its offset, with seconds only when it has some, and a date never changes.\
      `@TICKET-UI-0003` `@GENERAL-FR-0004` `@browser` `@high`

## Edit a Ticket

- [x] TICKET-SCREENS-TC-0033: Cancel changes nothing, and a refused save keeps the input.\
      `@TICKET-AC-0004` `@browser` `@high`
- [x] TICKET-SCREENS-TC-0034: An edit of an older Ticket keeps its version and untouched values.\
      `@TICKET-TEMPLATE-AC-0004` `@e2e` `@high`
- [x] TICKET-SCREENS-TC-0035: After a save, title and breadcrumb show the new values.\
      `@TICKET-UI-0004` `@e2e` `@high`
- [x] TICKET-SCREENS-TC-0036: An edit sends each kind of field with its type, only where it changed, and clears what was emptied.\
      `@TICKET-UI-0004` `@TICKET-FIELD-FR-0009` `@browser` `@high`
- [x] TICKET-SCREENS-TC-0037: Saving an unchanged Ticket returns to the detail and sends nothing.\
      `@TICKET-UI-0004` `@browser` `@medium`
- [x] TICKET-SCREENS-TC-0038: A refused edit can be sent again without another change.\
      `@TICKET-UI-0004` `@browser` `@medium`
- [x] TICKET-SCREENS-TC-0039: A double click on Save changes saves a Ticket once.\
      `@TICKET-UI-0004` `@browser` `@medium`
- [x] TICKET-SCREENS-TC-0040: An edit that follows a save at once sends no value that the user left alone, so the first save stays.\
      `@TICKET-UI-0004` `@browser` `@high`
- [x] TICKET-SCREENS-TC-0041: Edit ticket waits until the saved Ticket is loaded, and the form then shows the values just saved, so that adding to a text again keeps the first addition.\
      `@TICKET-UI-0004` `@browser` `@high`
- [x] TICKET-SCREENS-TC-0042: The same holds when the browser reports no connection between the save and the reload of the Ticket: a second edit does not undo the first one.\
      `@TICKET-UI-0004` `@browser` `@high`
- [x] TICKET-SCREENS-TC-0043: When the saved Ticket cannot be loaded again, the page says so with a retry, and no form opens with the values from before the save.\
      `@TICKET-UI-0004` `@TICKET-UI-0003` `@browser` `@medium`
- [x] TICKET-SCREENS-TC-0044: A stored text with line breaks in a one-line field is no change, so saving does not rewrite it.\
      `@TICKET-UI-0004` `@browser` `@medium`
- [ ] TICKET-SCREENS-TC-0045: After a save, the history shows the new event without a reload.\
      `@TICKET-UI-0005` `@browser` `@medium`

## Date and time in the Ticket form

- [x] TICKET-SCREENS-TC-0046: A date and time in a new Ticket is read in the account's time zone, whatever the device says.\
      `@TICKET-UI-0002` `@GENERAL-FR-0005` `@browser` `@high`
- [x] TICKET-SCREENS-TC-0047: In an account without a time zone, or with UTC, it is read in UTC.\
      `@TICKET-UI-0004` `@GENERAL-FR-0005` `@browser` `@high`
- [x] TICKET-SCREENS-TC-0048: The field names the time zone and shows the offset of the entered value, which follows when the date moves across a clock change.\
      `@TICKET-UI-0002` `@TICKET-UI-0004` `@GENERAL-FR-0005` `@browser` `@medium`
- [x] TICKET-SCREENS-TC-0049: A DATE field shows neither a time zone nor an offset.\
      `@TICKET-UI-0002` `@TICKET-UI-0004` `@GENERAL-FR-0005` `@browser` `@low`
- [x] TICKET-SCREENS-TC-0050: A time that does not exist is explained at the field and not saved, and can be corrected.\
      `@TICKET-UI-0002` `@TICKET-UI-0004` `@GENERAL-FR-0005` `@GENERAL-AC-0010` `@browser` `@high`
- [x] TICKET-SCREENS-TC-0051: A repeated time is not submitted until one offset is chosen, and each offset saves its own moment.\
      `@TICKET-UI-0002` `@TICKET-UI-0004` `@GENERAL-FR-0005` `@GENERAL-AC-0011` `@browser` `@high`
- [x] TICKET-SCREENS-TC-0052: An offset chosen for a repeated time is not used for another date or time that occurs once.\
      `@TICKET-UI-0002` `@TICKET-UI-0004` `@GENERAL-FR-0005` `@browser` `@high`
- [x] TICKET-SCREENS-TC-0053: A chosen offset stays for another time of that day that occurs twice, also after a time in between that occurs once.\
      `@TICKET-UI-0002` `@TICKET-UI-0004` `@GENERAL-FR-0005` `@browser` `@medium`
- [x] TICKET-SCREENS-TC-0054: Editing a stored repeated time shows its own offset as chosen, and choosing the other one saves it although the date and time read the same.\
      `@TICKET-UI-0004` `@TICKET-FR-0006` `@GENERAL-FR-0005` `@browser` `@high`
- [x] TICKET-SCREENS-TC-0055: Opening and saving a Ticket unchanged sends no date-time, also for (UTC+05:45), a repeated time, seconds and fractions of a second, and after a value was changed and typed back.\
      `@TICKET-UI-0004` `@TICKET-FR-0006` `@GENERAL-FR-0005` `@browser` `@high`
- [x] TICKET-SCREENS-TC-0056: A date-time that is the same moment in another spelling does not change the update time.\
      `@TICKET-FR-0006` `@integration` `@medium`
- [x] TICKET-SCREENS-TC-0057: Such a date-time adds nothing to the history of the Ticket.\
      `@TICKET-FR-0006` `@e2e` `@medium`
- [x] TICKET-SCREENS-TC-0058: An open form keeps its time zone, its label and the meaning of what was typed when the time zone changes in Account.\
      `@TICKET-UI-0002` `@TICKET-UI-0004` `@GENERAL-FR-0005` `@GENERAL-AC-0012` `@browser` `@high`
- [x] TICKET-SCREENS-TC-0059: After such a form is saved, the Ticket shows the same moment in the new time zone, and the next form uses the new one.\
      `@TICKET-UI-0004` `@GENERAL-FR-0005` `@browser` `@medium`
- [x] TICKET-SCREENS-TC-0060: While the time zone loads, no date-time can be entered in UTC by mistake, and what was typed in other fields stays when it arrives.\
      `@TICKET-UI-0002` `@GENERAL-FR-0005` `@browser` `@high`
- [x] TICKET-SCREENS-TC-0061: When the time zone cannot be read, date-time fields are locked with the reason, a changed title or DATE is saved, and no date-time changes.\
      `@TICKET-UI-0004` `@GENERAL-FR-0005` `@browser` `@high`
- [x] TICKET-SCREENS-TC-0062: A retry that reads the time zone unlocks the date-time fields in that time zone, not in UTC, and keeps everything that was typed.\
      `@TICKET-UI-0002` `@TICKET-UI-0004` `@GENERAL-FR-0005` `@browser` `@high`
- [x] TICKET-SCREENS-TC-0063: While the time zone cannot be read, a new Ticket that needs a date-time is refused with the reason, and one that does not need it is created.\
      `@TICKET-UI-0002` `@GENERAL-FR-0005` `@browser` `@medium`
- [x] TICKET-SCREENS-TC-0064: The minimum and maximum of a date-time can be read in the form in the reader's own time zone, each with the offset of its own date.\
      `@TICKET-UI-0002` `@TICKET-UI-0004` `@GENERAL-FR-0005` `@browser` `@medium`
- [x] TICKET-SCREENS-TC-0065: A date-time outside its limits is refused with the limit in the time zone of the form, and the limit itself is accepted.\
      `@TICKET-UI-0002` `@TICKET-UI-0004` `@GENERAL-FR-0005` `@TICKET-FIELD-BR-0002` `@browser` `@medium`
- [x] TICKET-SCREENS-TC-0066: In a repeated hour, limits compare moments and not clock times: the valid one of the two times is accepted and the other is refused.\
      `@TICKET-UI-0002` `@TICKET-FIELD-BR-0002` `@GENERAL-FR-0005` `@browser` `@medium`
- [x] TICKET-SCREENS-TC-0067: A date without a time is refused and never saved as empty, and only clearing the whole value removes it from the Ticket.\
      `@TICKET-UI-0004` `@TICKET-FR-0006` `@GENERAL-FR-0005` `@browser` `@high`
- [x] TICKET-SCREENS-TC-0068: After a failed save, the date-time and the chosen offset are still there, and saving again sends the same moment.\
      `@TICKET-UI-0002` `@TICKET-UI-0004` `@GENERAL-FR-0005` `@browser` `@medium`
- [x] TICKET-SCREENS-TC-0069: An empty form or a changed time zone does not count as unsaved, and an unfinished date-time or another offset does.\
      `@WORKSPACE-UI-0007` `@TICKET-UI-0002` `@TICKET-UI-0004` `@GENERAL-FR-0005` `@browser` `@medium`
- [x] TICKET-SCREENS-TC-0070: Typing a date and a time that occurs twice key by key keeps every key in each supported browser.\
      `@TICKET-UI-0002` `@GENERAL-FR-0005` `@browser` `@medium`
- [x] TICKET-SCREENS-TC-0071: Typing or stepping the seconds of a stored time changes only the seconds, also when they pass through zero.\
      `@TICKET-UI-0004` `@TICKET-FIELD-UI-0001` `@GENERAL-FR-0005` `@browser` `@medium`
- [ ] TICKET-SCREENS-TC-0072: Clearing one part of a stored date or time, such as the month, and typing it again changes only that part in each supported browser.\
      `@TICKET-UI-0004` `@TICKET-FIELD-UI-0001` `@GENERAL-FR-0005` `@browser` `@medium`
- [x] TICKET-SCREENS-TC-0073: A date of which only a part is typed is refused and not taken for no value.\
      `@TICKET-UI-0002` `@TICKET-UI-0004` `@GENERAL-FR-0005` `@browser` `@medium`
- [x] TICKET-SCREENS-TC-0074: A stored date-time that is cleared part by part with the keyboard counts as removed at the last part, before the input is left.\
      `@TICKET-UI-0004` `@GENERAL-FR-0005` `@browser` `@low`
- [ ] TICKET-SCREENS-TC-0075: Enter pressed in the input whose last part was just cleared saves the form with the date-time removed, in each supported browser.\
      `@TICKET-UI-0004` `@GENERAL-FR-0005` `@browser` `@low`
- [x] TICKET-SCREENS-TC-0076: A date-time after the end of the year 9999 in UTC is explained and not sent; the last minute before it is.\
      `@TICKET-UI-0002` `@GENERAL-FR-0005` `@browser` `@low`
- [x] TICKET-SCREENS-TC-0077: The time zone, limits and explanation are read out with their field.\
      `@TICKET-UI-0002` `@TICKET-UI-0004` `@GENERAL-FR-0005` `@browser` `@medium`
- [x] TICKET-SCREENS-TC-0078: The offset of a repeated time can be chosen with the keyboard alone, and the choice is read out with its field.\
      `@TICKET-UI-0002` `@TICKET-UI-0004` `@GENERAL-FR-0005` `@browser` `@low`
- [ ] TICKET-SCREENS-TC-0079: The forms with a date-time, an explanation, a choice of offset and locked fields look as approved, also on a phone.\
      `@TICKET-UI-0002` `@TICKET-UI-0004` `@GENERAL-FR-0005` `@visual` `@medium`
- [ ] TICKET-SCREENS-TC-0080: The longest time zone name fits beside a date-time on a phone.\
      `@TICKET-UI-0002` `@TICKET-UI-0004` `@GENERAL-FR-0005` `@visual` `@low`
- [x] TICKET-SCREENS-TC-0081: After a time zone is chosen in Account, a date-time entered in a Ticket is stored as that moment, reads the same after a reload, and shows the same moment to a User in another time zone.\
      `@TICKET-UI-0002` `@GENERAL-FR-0004` `@GENERAL-FR-0005` `@e2e` `@high`

## Ticket history

- [x] TICKET-SCREENS-TC-0082: Event times and date-time values are in the account's time zone, and a date stays.\
      `@TICKET-UI-0005` `@GENERAL-FR-0004` `@browser` `@medium`
- [x] TICKET-SCREENS-TC-0083: Missing, empty, zero and false read differently.\
      `@TICKET-UI-0005` `@unit` `@medium`
- [x] TICKET-SCREENS-TC-0084: Long text shows a diff, and text that is too large shows both values.\
      `@TICKET-UI-0005` `@unit` `@low`
- [ ] TICKET-SCREENS-TC-0085: Changing the page closes the open event, and empty, denied and failed read differently.\
      `@TICKET-UI-0005` `@browser` `@medium`

## Ticket discussions

- [x] TICKET-SCREENS-TC-0086: A new discussion opens after it is created, and a refused one keeps its text and says why.\
      `@TICKET-UI-0006` `@browser` `@high`
- [x] TICKET-SCREENS-TC-0087: A discussion and its comment are there after a reload.\
      `@TICKET-FR-0008` `@TICKET-FR-0009` `@e2e` `@high`
- [x] TICKET-SCREENS-TC-0088: A new comment is shown on its page, and a refused one keeps its text.\
      `@TICKET-UI-0006` `@browser` `@high`
- [x] TICKET-SCREENS-TC-0089: An unsent comment survives tabs and views and is dropped only when confirmed.\
      `@TICKET-UI-0006` `@browser` `@high`
- [x] TICKET-SCREENS-TC-0090: An unsent discussion survives editing the Ticket, and leaving the page asks.\
      `@TICKET-UI-0006` `@browser` `@high`
- [x] TICKET-SCREENS-TC-0091: A text that is being sent cannot be sent again after leaving and coming back.\
      `@TICKET-UI-0006` `@browser` `@high`
- [x] TICKET-SCREENS-TC-0092: A double click on the button that sends a text sends it once.\
      `@TICKET-UI-0006` `@browser` `@high`
- [x] TICKET-SCREENS-TC-0093: A late answer leaves a text alone that was entered meanwhile.\
      `@TICKET-UI-0006` `@browser` `@high`
- [x] TICKET-SCREENS-TC-0094: A comment refused after the user left and came back says why.\
      `@TICKET-UI-0006` `@browser` `@high`
- [x] TICKET-SCREENS-TC-0095: A comment confirmed after the user left and came back is shown on its page.\
      `@TICKET-UI-0006` `@browser` `@medium`
- [ ] TICKET-SCREENS-TC-0096: A confirmed comment is shown when somebody else comments right after it, and when the discussion cannot be loaded again.\
      `@TICKET-UI-0006` `@browser` `@medium`
- [ ] TICKET-SCREENS-TC-0097: A comment confirmed while the list is shown updates its count and order there.\
      `@TICKET-UI-0006` `@browser` `@low`
- [x] TICKET-SCREENS-TC-0098: A discussion confirmed after the user edited the Ticket opens, and no sent text stays in the form.\
      `@TICKET-UI-0006` `@browser` `@high`
- [x] TICKET-SCREENS-TC-0099: A blank description and a too long title or comment name the field, or the limit, before anything is sent.\
      `@TICKET-UI-0006` `@browser` `@medium`
- [ ] TICKET-SCREENS-TC-0100: A blank title, a blank comment and a too long description do the same.\
      `@TICKET-UI-0006` `@browser` `@low`
- [x] TICKET-SCREENS-TC-0101: The list and the comments show 20 per page, and the next page can be reached.\
      `@TICKET-UI-0006` `@browser` `@medium`
- [x] TICKET-SCREENS-TC-0102: The list tells failed from denied, and a retry loads it.\
      `@TICKET-UI-0006` `@browser` `@medium`
- [x] TICKET-SCREENS-TC-0103: Comments that may not be read say so.\
      `@TICKET-UI-0006` `@browser` `@medium`
- [x] TICKET-SCREENS-TC-0104: When a comment is confirmed while the question about unsaved changes is open, the focus stays in the question.\
      `@TICKET-UI-0006` `@WORKSPACE-UI-0007` `@browser` `@medium`
- [x] TICKET-SCREENS-TC-0105: When a discussion is confirmed while the question about unsaved changes is open, the focus stays in the question.\
      `@TICKET-UI-0006` `@WORKSPACE-UI-0007` `@browser` `@medium`
- [x] TICKET-SCREENS-TC-0106: After a discarded draft, the focus is on the heading of the list or on Write a comment.\
      `@TICKET-UI-0006` `@browser` `@medium`
- [ ] TICKET-SCREENS-TC-0107: An open discussion tells failed from denied, and comments that failed to load offer a retry.\
      `@TICKET-UI-0006` `@browser` `@medium`
- [x] TICKET-SCREENS-TC-0108: The last activity in the list, the start of a discussion and each comment show their time in the account's time zone with its offset.\
      `@TICKET-UI-0006` `@GENERAL-FR-0004` `@browser` `@medium`

## Ticket Types

- [x] TICKET-SCREENS-TC-0109: [#667] [#671] Both administration lists start from their defaults on every visit and log no error.\
      `@TICKET-TYPE-UI-0001` `@browser` `@medium`
- [x] TICKET-SCREENS-TC-0110: Retiring asks first, and Cancel changes nothing.\
      `@TICKET-TYPE-UI-0001` `@browser` `@high`
- [x] TICKET-SCREENS-TC-0111: A wide-gamut color is kept until the manager chooses another.\
      `@TICKET-TYPE-UI-0001` `@browser` `@low`
- [x] TICKET-SCREENS-TC-0112: Creating needs a key and a name, a refusal keeps both, and the next attempt opens the new Type.\
      `@TICKET-TYPE-UI-0001` `@browser` `@medium`
- [x] TICKET-SCREENS-TC-0113: A chosen Field that is not usable blocks creation.\
      `@TICKET-TYPE-UI-0001` `@browser` `@medium`
- [x] TICKET-SCREENS-TC-0114: Saving sends only what changed, and Cancel then returns to the values saved last.\
      `@TICKET-TYPE-UI-0001` `@browser` `@medium`
- [x] TICKET-SCREENS-TC-0115: Clicking Confirm retirement twice sends one change, and the page then shows the result of that change.\
      `@TICKET-TYPE-UI-0001` `@browser` `@medium`
- [x] TICKET-SCREENS-TC-0116: Leaving without saving asks first and keeps the stored appearance.\
      `@TICKET-TYPE-AC-0001` `@browser` `@medium`
- [x] TICKET-SCREENS-TC-0117: After the icon is saved, the form still shows that icon.\
      `@TICKET-TYPE-UI-0001` `@browser` `@medium`
- [x] TICKET-SCREENS-TC-0118: Reset appearance removes the previous save success message.\
      `@TICKET-TYPE-UI-0001` `@browser` `@low`
- [ ] TICKET-SCREENS-TC-0172: After the color is saved, the form still shows that color.\
      `@TICKET-TYPE-UI-0001` `@browser` `@medium`
- [ ] TICKET-SCREENS-TC-0173: Choosing another color or icon removes the previous save success message.\
      `@TICKET-TYPE-UI-0001` `@browser` `@low`
- [x] TICKET-SCREENS-TC-0176: The badge previews show the chosen color and icon before they are saved.\
      `@TICKET-TYPE-UI-0001` `@browser` `@low`
- [x] TICKET-SCREENS-TC-0177: After a retired Type is active again, the page no longer says that new Tickets cannot use it.\
      `@TICKET-TYPE-UI-0001` `@browser` `@low`
- [x] TICKET-SCREENS-TC-0119: A refused change of name or appearance keeps the input and claims no success.\
      `@TICKET-TYPE-AC-0002` `@browser` `@high`
- [x] TICKET-SCREENS-TC-0120: A refused retirement keeps Retired chosen, claims no success and asks again on the next attempt.\
      `@TICKET-TYPE-AC-0002` `@browser` `@medium`
- [x] TICKET-SCREENS-TC-0121: Without a network connection, creating or saving a Type says that it failed, keeps the input and lets the user cancel. Nothing is sent later.\
      `@TICKET-TYPE-AC-0002` `@WORKSPACE-UI-0007` `@browser` `@high`
- [ ] TICKET-SCREENS-TC-0122: Switching between General and Templates keeps unsaved changes.\
      `@TICKET-TYPE-UI-0001` `@browser` `@medium`
- [ ] TICKET-SCREENS-TC-0123: After a rename, retirement or new color, the list and the Create ticket form show the new state.\
      `@TICKET-TYPE-AC-0005` `@browser` `@medium`

## Fields and Templates

- [x] TICKET-SCREENS-TC-0124: Registering, relabeling and archiving work, and a taken key keeps the input.\
      `@TICKET-FIELD-UI-0001` `@e2e` `@medium`
- [x] TICKET-SCREENS-TC-0125: Creating needs a key, a label and a data type, and a refusal keeps them for the next attempt.\
      `@TICKET-FIELD-UI-0001` `@browser` `@medium`
- [x] TICKET-SCREENS-TC-0126: A refused label keeps the input, and after a save Cancel returns to the label saved last.\
      `@TICKET-FIELD-UI-0001` `@browser` `@medium`
- [x] TICKET-SCREENS-TC-0127: An empty English label cannot be saved.\
      `@TICKET-FIELD-UI-0001` `@browser` `@low`
- [x] TICKET-SCREENS-TC-0128: After a Field is created, another click before its page opens sends nothing.\
      `@TICKET-FIELD-UI-0001` `@browser` `@low`
- [x] TICKET-SCREENS-TC-0129: A stale draft is kept, reviewed against the new version and activated only after a confirmation.\
      `@TICKET-FIELD-UI-0001` `@e2e` `@high`
- [x] TICKET-SCREENS-TC-0130: An archived member blocks activation until it is removed.\
      `@TICKET-FIELD-UI-0001` `@e2e` `@medium`
- [x] TICKET-SCREENS-TC-0131: A version shows its times and date-time limits in the account's time zone, and a date limit stays.\
      `@TICKET-FIELD-UI-0001` `@GENERAL-FR-0004` `@browser` `@medium`
- [x] TICKET-SCREENS-TC-0132: The list of versions shows the day of the account's time zone.\
      `@TICKET-FIELD-UI-0001` `@GENERAL-FR-0004` `@browser` `@low`
- [x] TICKET-SCREENS-TC-0133: The review before an activation shows date-time limits in the account's time zone, before and after.\
      `@TICKET-FIELD-UI-0001` `@GENERAL-FR-0004` `@browser` `@medium`
- [x] TICKET-SCREENS-TC-0134: The comparison with a newer version stays readable while a date-time limit is typed.\
      `@TICKET-FIELD-UI-0001` `@GENERAL-FR-0004` `@browser` `@medium`
- [x] TICKET-SCREENS-TC-0135: The review lists each changed language, rule and option.\
      `@TICKET-FIELD-UI-0001` `@unit` `@medium`
- [ ] TICKET-SCREENS-TC-0136: An activation whose answer is lost shows the version that is active now and does not activate twice.\
      `@TICKET-FIELD-UI-0001` `@browser` `@high`
- [ ] TICKET-SCREENS-TC-0137: Archiving with unsaved labels archives only, and a second click sends nothing.\
      `@TICKET-FIELD-UI-0001` `@browser` `@medium`
- [ ] TICKET-SCREENS-TC-0138: In Translations, Cancel, Escape and Close drop only the edits of the panel, Done keeps them, and focus returns.\
      `@TICKET-FIELD-UI-0002` `@browser` `@medium`

## Date and time limits in a Template

- [x] TICKET-SCREENS-TC-0139: A manager enters the minimum and maximum of a date-time in the account's time zone, and the new version holds these moments, while a DATE limit stays the date that was entered.\
      `@TICKET-FIELD-UI-0001` `@GENERAL-FR-0005` `@browser` `@high`
- [x] TICKET-SCREENS-TC-0140: The first Template of a new Type takes its date-time limits the same way.\
      `@TICKET-TYPE-UI-0001` `@TICKET-FIELD-UI-0001` `@GENERAL-FR-0005` `@browser` `@medium`
- [x] TICKET-SCREENS-TC-0141: A new version keeps every date-time limit that was not touched exactly, also with seconds and fractions of a second.\
      `@TICKET-FIELD-UI-0001` `@GENERAL-FR-0005` `@TICKET-FIELD-BR-0002` `@browser` `@high`
- [x] TICKET-SCREENS-TC-0142: The editor and its review keep one time zone for every limit when the account's time zone changes.\
      `@TICKET-FIELD-UI-0001` `@GENERAL-FR-0005` `@browser` `@high`
- [ ] TICKET-SCREENS-TC-0143: The comparison with a newer version keeps that time zone as well.\
      `@TICKET-FIELD-UI-0001` `@GENERAL-FR-0005` `@browser` `@low`
- [x] TICKET-SCREENS-TC-0144: A limit without a time, that does not exist or lacks its offset marks the Field and blocks the review, and is still there after another Field was opened.\
      `@TICKET-TYPE-UI-0001` `@TICKET-FIELD-UI-0001` `@GENERAL-FR-0005` `@browser` `@medium`
- [x] TICKET-SCREENS-TC-0145: A limit of which only a part is typed, such as a date without its year, blocks the review after another Field was opened, and does not count as no limit.\
      `@TICKET-FIELD-UI-0001` `@GENERAL-FR-0005` `@browser` `@medium`
- [x] TICKET-SCREENS-TC-0146: Such a limit also blocks the review when the sheet was closed with Escape.\
      `@TICKET-FIELD-UI-0001` `@GENERAL-FR-0005` `@browser` `@medium`
- [x] TICKET-SCREENS-TC-0147: An unfinished limit says what is missing when its Field is opened again.\
      `@TICKET-FIELD-UI-0001` `@GENERAL-FR-0005` `@browser` `@low`
- [x] TICKET-SCREENS-TC-0148: When the time zone cannot be read, date-time limits are locked, and a version with other changes keeps them.\
      `@TICKET-FIELD-UI-0001` `@GENERAL-FR-0005` `@browser` `@high`
- [x] TICKET-SCREENS-TC-0149: A minimum may equal the maximum but not be later, compared as moments, also inside a repeated hour.\
      `@TICKET-FIELD-UI-0001` `@GENERAL-FR-0005` `@TICKET-FIELD-BR-0002` `@browser` `@medium`
- [x] TICKET-SCREENS-TC-0150: A date-time limit entered again as the same moment is no change, and its other offset is one.\
      `@TICKET-FIELD-UI-0001` `@GENERAL-FR-0005` `@unit` `@medium`
- [x] TICKET-SCREENS-TC-0151: Clearing a date-time limit removes it from the new version, and a date without a time does not.\
      `@TICKET-FIELD-UI-0001` `@GENERAL-FR-0005` `@browser` `@medium`
- [ ] TICKET-SCREENS-TC-0152: The editor with date-time limits looks as approved beside the list and in the sheet on a phone.\
      `@TICKET-FIELD-UI-0001` `@GENERAL-FR-0005` `@visual` `@medium`

## Comment editing, deletion and ordering on screen

- [ ] TICKET-SCREENS-TC-0153: A User edits a comment, sees it marked as edited, reads the difference, deletes it, sees the tombstone and restores it, and all of it is there after a reload.\
      `@TICKET-FR-0013` `@TICKET-FR-0014` `@e2e` `@high`
- [ ] TICKET-SCREENS-TC-0154: Edit, Delete, Restore and revision history are offered only to those who may use them on that comment.\
      `@TICKET-UI-0007` `@browser` `@high`
- [x] TICKET-SCREENS-TC-0155: A refused save of an edit keeps the entered text and says that it was not saved.\
      `@TICKET-UI-0007` `@browser` `@high`
- [ ] TICKET-SCREENS-TC-0156: A failed or out-of-date edit keeps the entered text and says why, and an edit is sent once, also after leaving and coming back.\
      `@TICKET-UI-0006` `@browser` `@high`
- [ ] TICKET-SCREENS-TC-0157: An unsent edit survives tabs, views and editing the Ticket, and cancelling or leaving the page asks before it is lost.\
      `@TICKET-UI-0006` `@browser` `@high`
- [x] TICKET-SCREENS-TC-0158: Delete asks for confirmation, a cancelled delete sends nothing, and a confirmed one shows the tombstone without the text until it is restored.\
      `@TICKET-UI-0007` `@browser` `@high`
- [ ] TICKET-SCREENS-TC-0159: A refused or failed delete or restore leaves the comment as it was and says so.\
      `@TICKET-UI-0007` `@browser` `@high`
- [ ] TICKET-SCREENS-TC-0160: After a delete the text and its revisions are gone from the screen, also from an open history, after changing order or page and after coming back.\
      `@TICKET-FR-0014` `@browser` `@high`
- [ ] TICKET-SCREENS-TC-0161: A tombstone past its deadline offers no Restore, and a Restore pressed on a page opened earlier is explained and leaves the tombstone.\
      `@TICKET-FR-0015` `@browser` `@high`
- [ ] TICKET-SCREENS-TC-0162: The edited mark has a name for assistive technology, works with the keyboard, shows the last edit time in the account's time zone, and history returns the focus to it.\
      `@TICKET-UI-0007` `@GENERAL-FR-0004` `@browser` `@medium`
- [ ] TICKET-SCREENS-TC-0163: Tombstone, edit and history texts appear in every interface language.\
      `@GENERAL-FR-0002` `@unit` `@low`
- [ ] TICKET-SCREENS-TC-0164: Revision history shows Markdown and HTML in a comment safely, without running or loading anything from it.\
      `@TICKET-UI-0007` `@browser` `@high`
- [x] TICKET-SCREENS-TC-0165: A temporary comment order reorders across all pages, saves nothing to the account and is gone when the discussion is opened again.\
      `@TICKET-FR-0012` `@browser` `@high`
- [ ] TICKET-SCREENS-TC-0166: The order controls of the list and of a discussion start from a saved oldest first, the list reorders across all pages at once, and neither writes to the address or the browser.\
      `@TICKET-FR-0012` `@browser` `@high`
- [ ] TICKET-SCREENS-TC-0167: A temporary order is gone after a reload, after leaving the Ticket and, for comments, after switching discussions, and the two controls never affect each other.\
      `@TICKET-FR-0012` `@browser` `@medium`
- [x] TICKET-SCREENS-TC-0168: A save refused because somebody deleted the comment meanwhile keeps the entered text readable and says why.\
      `@TICKET-UI-0007` `@browser` `@high`
- [ ] TICKET-SCREENS-TC-0169: When the comment changed after editing began, its current text is shown before a save can replace it.\
      `@TICKET-UI-0007` `@browser` `@high`
- [x] TICKET-SCREENS-TC-0170: The retention field in Settings does not send an invalid number, saves a valid one, and is absent for whoever may not read it.\
      `@TICKET-FR-0015` `@browser` `@medium`
- [ ] TICKET-SCREENS-TC-0171: With newest first, a confirmed comment is shown on the page that holds it, and an unsent text survives a change of order.\
      `@TICKET-UI-0006` `@browser` `@high`
