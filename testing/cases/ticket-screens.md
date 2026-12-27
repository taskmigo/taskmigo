# Ticket screens

Requirements: [ticket-screens.md](../../docs/product/ticket-screens.md).

## Ticket list

- [x] The list tells populated, empty and failed apart, in both themes and on small screens. (TICKET-UI-0001; visual; medium)
  - `screens.spec.ts › Ticket list, empty and error states`
- [x] Basic and Expression do not mix, and Apply needs a valid expression. (TICKET-UI-0001; e2e; high)
  - `advanced-search.spec.ts › completes and validates registered fields without changing results until Apply`
  - `ticket-search-model.test.ts › uses the exact expression without hidden Basic criteria`
- [x] A search that the server refuses keeps the applied results and the draft. (TICKET-UI-0001; component; high)
  - `data-table.toolbar.browser.test.tsx › a rejected confirmation keeps the applied search and the panel open`
- [x] A late answer to an earlier filter does not replace the newer result. (TICKET-UI-0001; e2e; high)
  - `read-recovery.spec.ts › preserves applied results and serializes filter submissions during a delayed read`
- [ ] A later page that became empty offers Previous and First page, and keeps the filter. (TICKET-UI-0001; feature; medium)
- [ ] When Ticket Types cannot be loaded, the list says so and stays readable. (TICKET-UI-0001; feature; medium)
- [x] Updated shows the day of the account's time zone. (TICKET-UI-0001, GENERAL-FR-0004; feature; medium)
  - `screens.browser.test.tsx › the Ticket list shows the date of the last update in the account's time zone, in rows and in cards`
- [x] On a compact screen, Updated shows the same day. (TICKET-UI-0001, GENERAL-FR-0004; feature; medium)
  - `screens.browser.test.tsx › the Ticket list shows the date of the last update in the account's time zone, in rows and in cards`
- [ ] Column choices of one User do not appear for the next User of the same browser. (TICKET-UI-0001; feature; low)

## Create a Ticket

- [x] The form creates a Ticket and returns to the list. (TICKET-UI-0002; e2e; high)
  - `creation-and-editing.spec.ts › creates and edits a Ticket through the deployed workspace`
- [x] A failure keeps the input, and a retry creates one Ticket. (TICKET-AC-0001; e2e; high)
  - `submission-recovery.spec.ts › preserves Ticket creation input and permits explicit retry after`
- [x] A Ticket whose answer was lost is not shown as created, and is found after a reload. (TICKET-UI-0002; e2e; high)
  - `submission-recovery.spec.ts › recovers the committed Ticket after its creation response is lost`
- [x] A double click creates one Ticket. (TICKET-UI-0002; e2e; high)
  - `submission-recovery.spec.ts › does not submit a second Ticket while the first creation is pending`
- [x] A form whose Template was replaced fails and keeps its input. (TICKET-AC-0002; e2e; high)
  - `stale-template.spec.ts › rejects a stale create form without losing its input or creating a Ticket`
- [x] Changing the Type clears the values of the earlier Type, and none of them is sent. (TICKET-UI-0002; feature; high)
  - `ticket-forms.browser.test.tsx › another Ticket type starts with empty fields and keeps the title and status`
- [x] Choosing the Type that is already chosen keeps every entered value. (TICKET-UI-0002; feature; high)
  - `ticket-forms.browser.test.tsx › another Ticket type starts with empty fields and keeps the title and status`
- [x] Zero, No and several options are sent as entered, and empty fields are left out. (TICKET-UI-0002, TICKET-FIELD-FR-0009; feature; high)
  - `ticket-forms.browser.test.tsx › a new Ticket sends the entered values once and leaves out the empty ones`
- [x] A value that the Template refuses is explained before anything is sent, and the message goes when the value changes. (TICKET-FIELD-BR-0002, TICKET-UI-0002; feature; medium)
  - `ticket-forms.browser.test.tsx › a value that the browser accepts but the Template does not is explained before it is sent`
- [x] After a Ticket is created, another click before the list opens sends nothing. (TICKET-UI-0002; feature; high)
  - `leave-while-saving.browser.test.tsx › sends it once, also while the next page is still opening`
- [ ] Failed Types offer a retry, and no eligible Type is said to be none. (TICKET-UI-0002; feature; medium)

## Description editor

- [x] Switching modes keeps the source byte for byte. (TICKET-UI-0002; component; high)
  - `markdown-table.browser.test.tsx › keeps original bytes across an unchanged mode switch`
- [x] Tables are created, pasted and edited with the keyboard. (TICKET-UI-0002; component; medium)
  - `markdown-table.browser.test.tsx › creates, navigates and edits a table through localized controls`
  - `markdown-table.browser.test.tsx › pastes Markdown, protects the header and final column, and restores deleted tables`
- [x] Unsupported Markdown stays in source mode. (TICKET-UI-0002; unit; high)
  - `markdown-document.test.ts › keeps unsupported tables in source mode`
- [ ] Typing Vietnamese or Japanese with an input method keeps every character and does not open a command menu. (TICKET-UI-0002; component; high)

## Ticket detail

- [x] The breadcrumb shows a skeleton, then the title. (TICKET-UI-0003; e2e; medium)
  - `read-recovery.spec.ts › shows a breadcrumb skeleton while the Ticket title is loading`
- [x] A failed read offers a retry. (TICKET-UI-0003; e2e; medium)
  - `read-recovery.spec.ts › recovers a failed Ticket detail read through explicit retry`
- [x] Raw HTML, unsafe links and images do nothing by themselves. (TICKET-UI-0003; component; high)
  - `markdown-content.browser.test.tsx › renders raw HTML as inert visible text`
  - `markdown-content.browser.test.tsx › links to images instead of requesting them`
- [x] Task checkboxes have a name for screen readers. (TICKET-UI-0003; component; medium)
  - `markdown-content.browser.test.tsx › shows the state of each task and keeps its links`
- [x] A code block colors the keywords of its language, also when they are in capitals such as SQL `SELECT`, in the oldest supported Firefox. (TICKET-UI-0003; component; medium)
  - `markdown-content.browser.test.tsx › names and colors`
- [ ] Keywords of other languages that ignore case, such as PHP, PowerShell and HTML, have the same colors in capitals and in small letters. (TICKET-UI-0003; component; low)
- [x] An older Ticket shows its own fields, labels and values. (TICKET-TEMPLATE-AC-0003; unit; high)
  - `ticket-form-values.test.ts › shows each stored key with the label of its own Template version`
- [x] A date-time shows in the account's time zone with its offset, with seconds only when it has some, and a date never changes. (TICKET-UI-0003, GENERAL-FR-0004; feature; high)
  - `screens.browser.test.tsx › a Ticket shows its DATETIME values, with seconds only when there are some, and leaves a DATE alone`

## Edit a Ticket

- [x] Cancel changes nothing, and a refused save keeps the input. (TICKET-AC-0004; e2e; high)
  - `access-recovery.spec.ts › preserves unsaved changes when the Ticket update receives a forbidden response`
- [x] An edit of an older Ticket keeps its version and untouched values. (TICKET-TEMPLATE-AC-0004; e2e; high)
  - `historical-template.spec.ts › preserves historical values and constraints after Field archive and Template replacement`
- [x] After a save, title and breadcrumb show the new values. (TICKET-UI-0004; e2e; high)
  - `creation-and-editing.spec.ts › creates and edits a Ticket through the deployed workspace`
- [x] An edit sends each kind of field with its type, only where it changed, and clears what was emptied. (TICKET-UI-0004, TICKET-FIELD-FR-0009; feature; high)
  - `ticket-forms.browser.test.tsx › an edit sends each changed value with its type and clears the emptied ones`
- [x] Saving an unchanged Ticket returns to the detail and sends nothing. (TICKET-UI-0004; feature; medium)
  - `ticket-forms.browser.test.tsx › saving an unchanged Ticket closes the editor without a request`
- [x] A refused edit can be sent again without another change. (TICKET-UI-0004; feature; medium)
  - `ticket-forms.browser.test.tsx › a refused edit keeps every value and can be sent again unchanged`
- [x] A double click on Save changes saves a Ticket once. (TICKET-UI-0004; feature; medium)
  - `ticket-forms.browser.test.tsx › an edit sends each changed value with its type and clears the emptied ones`
- [x] An edit that follows a save at once sends no value that the user left alone, so the first save stays. (TICKET-UI-0004; feature; high)
  - `ticket-forms.browser.test.tsx › a saved Ticket can be edited again once its saved values are read back`
- [x] Edit ticket waits until the saved Ticket is loaded, and the form then shows the values just saved, so that adding to a text again keeps the first addition. (TICKET-UI-0004; feature; high)
  - `ticket-forms.browser.test.tsx › a saved Ticket can be edited again once its saved values are read back`
- [x] The same holds when the browser reports no connection between the save and the reload of the Ticket: a second edit does not undo the first one. (TICKET-UI-0004; feature; high)
  - `ticket-forms.browser.test.tsx › a Ticket saved while the connection drops can be edited again once it is read back online`
- [x] When the saved Ticket cannot be loaded again, the page says so with a retry, and no form opens with the values from before the save. (TICKET-UI-0004, TICKET-UI-0003; feature; medium)
  - `ticket-forms.browser.test.tsx › a saved Ticket that cannot be read back offers a retry and no form with the old values`
- [x] A stored text with line breaks in a one-line field is no change, so saving does not rewrite it. (TICKET-UI-0004; feature; medium)
  - `ticket-forms.browser.test.tsx › saving an unchanged Ticket closes the editor without a request`
- [ ] After a save, the history shows the new event without a reload. (TICKET-UI-0005; feature; medium)

## Date and time in the Ticket form

- [x] A date and time in a new Ticket is read in the account's time zone, whatever the device says. (TICKET-UI-0002, GENERAL-FR-0005; feature; high)
  - `ticket-forms.browser.test.tsx › of a new Ticket is in the time zone of the account; a date has none`
  - `ticket-forms.browser.test.tsx › follows the rules of the server in %s, not the browser's`
- [x] In an account without a time zone, or with UTC, it is read in UTC. (TICKET-UI-0004, GENERAL-FR-0005; feature; high)
  - `ticket-forms.browser.test.tsx › an edit sends each changed value with its type and clears the emptied ones`
- [x] The field names the time zone and shows the offset of the entered value, which follows when the date moves across a clock change. (TICKET-UI-0002, TICKET-UI-0004, GENERAL-FR-0005; feature; medium)
  - `date-time-input.browser.test.tsx › reads the entry in the account's time zone and names it with the offset of that date`
- [x] A DATE field shows neither a time zone nor an offset. (TICKET-UI-0002, TICKET-UI-0004, GENERAL-FR-0005; feature; low)
  - `ticket-forms.browser.test.tsx › of a new Ticket is in the time zone of the account; a date has none`
- [x] A time that does not exist is explained at the field and not saved, and can be corrected. (TICKET-UI-0002, TICKET-UI-0004, GENERAL-FR-0005, GENERAL-AC-0010; feature; high)
  - `date-time-input.browser.test.tsx › explains a time that does not exist`
  - `ticket-forms.browser.test.tsx › is not sent while it does not exist or can mean two moments`
- [x] A time that occurs twice is not saved until one of its two offsets is chosen, and each choice saves its own moment. (TICKET-UI-0002, TICKET-UI-0004, GENERAL-FR-0005, GENERAL-AC-0011; feature; high)
  - `date-time-input.browser.test.tsx › asks which of two moments is meant`
  - `ticket-forms.browser.test.tsx › is not sent while it does not exist or can mean two moments`
- [x] An offset chosen for a repeated time is not used for another date or time that occurs once. (TICKET-UI-0002, TICKET-UI-0004, GENERAL-FR-0005; feature; high)
  - `date-time-input.browser.test.tsx › asks which of two moments is meant`
- [x] A chosen offset stays for another time of that day that occurs twice, also after a time in between that occurs once. (TICKET-UI-0002, TICKET-UI-0004, GENERAL-FR-0005; feature; medium)
  - `date-time-input.browser.test.tsx › keeps the chosen offset while another time that occurs twice is entered`
- [x] Editing a stored repeated time shows its own offset as chosen, and choosing the other one saves it although the date and time read the same. (TICKET-UI-0004, TICKET-FR-0006, GENERAL-FR-0005; feature; high)
  - `ticket-forms.browser.test.tsx › that occurs twice can move to its other offset`
- [x] Opening and saving a Ticket unchanged sends no date-time, also for (UTC+05:45), a repeated time, seconds and fractions of a second, and after a value was changed and typed back. (TICKET-UI-0004, TICKET-FR-0006, GENERAL-FR-0005; feature; high)
  - `ticket-forms.browser.test.tsx › in %s that is entered again as it was is not sent`
  - `ticket-forms.browser.test.tsx › saving an unchanged Ticket closes the editor without a request`
- [x] A date-time that is the same moment in another spelling does not change the update time. (TICKET-FR-0006; integration; medium)
  - `TicketConcurrencyHistoryIntegrationTest.shouldNotWriteEquivalentPatch`
- [x] Such a date-time adds nothing to the history of the Ticket. (TICKET-FR-0006; e2e; medium)
  - `time-zone.spec.ts › are entered in the time zone of one account and read in the time zone of another`
- [x] An open form keeps its time zone, its label and the meaning of what was typed when the time zone changes in Account. (TICKET-UI-0002, TICKET-UI-0004, GENERAL-FR-0005, GENERAL-AC-0012; feature; high)
  - `date-time-input.browser.test.tsx › stays when the account changes`
  - `ticket-forms.browser.test.tsx › keeps the time zone of its form, and shows in the new one after the save`
  - `ticket-forms.browser.test.tsx › of a new Ticket keeps the time zone that applied when the first one appeared`
- [x] After such a form is saved, the Ticket shows the same moment in the new time zone, and the next form uses the new one. (TICKET-UI-0004, GENERAL-FR-0005; feature; medium)
  - `ticket-forms.browser.test.tsx › keeps the time zone of its form, and shows in the new one after the save`
- [x] While the time zone loads, no date-time can be entered in UTC by mistake, and what was typed in other fields stays when it arrives. (TICKET-UI-0002, GENERAL-FR-0005; feature; high)
  - `ticket-forms.browser.test.tsx › can be entered once the time zone is there, and other values stay`
  - `date-time-input.browser.test.tsx › locks the value until the time zone can be read`
- [x] When the time zone cannot be read, date-time fields are locked with the reason, a changed title or DATE is saved, and no date-time changes. (TICKET-UI-0004, GENERAL-FR-0005; feature; high)
  - `ticket-forms.browser.test.tsx › stays as it is while the time zone cannot be read, and other values are saved`
- [x] A retry that reads the time zone unlocks the date-time fields in that time zone, not in UTC, and keeps everything that was typed. (TICKET-UI-0002, TICKET-UI-0004, GENERAL-FR-0005; feature; high)
  - `ticket-forms.browser.test.tsx › can be entered once the time zone is there, and other values stay`
- [x] While the time zone cannot be read, a new Ticket that needs a date-time is refused with the reason, and one that does not need it is created. (TICKET-UI-0002, GENERAL-FR-0005; feature; medium)
  - `ticket-forms.browser.test.tsx › that is required stops a new Ticket while the time zone cannot be read`
  - `ticket-forms.browser.test.tsx › that is optional does not stop a new Ticket while the time zone cannot be read`
- [x] The minimum and maximum of a date-time can be read in the form in the reader's own time zone, each with the offset of its own date. (TICKET-UI-0002, TICKET-UI-0004, GENERAL-FR-0005; feature; medium)
  - `date-time-input.browser.test.tsx › states its limits, each with the offset of its own date`
  - `ticket-forms.browser.test.tsx › outside its limits is refused, and the limits read in the time zone of the account`
- [x] A date-time outside its limits is refused with the limit in the time zone of the form, and the limit itself is accepted. (TICKET-UI-0002, TICKET-UI-0004, GENERAL-FR-0005, TICKET-FIELD-BR-0002; feature; medium)
  - `ticket-forms.browser.test.tsx › outside its limits is refused, and the limits read in the time zone of the account`
  - `date-time-input.browser.test.tsx › refuses %s outside its limits, but not the limits themselves`
- [x] In a repeated hour, limits compare moments and not clock times: the valid one of the two times is accepted and the other is refused. (TICKET-UI-0002, TICKET-FIELD-BR-0002, GENERAL-FR-0005; feature; medium)
  - `ticket-forms.browser.test.tsx › that occurs twice is within its limits only with the offset that is`
- [x] A date without a time is refused and never saved as empty, and only clearing the whole value removes it from the Ticket. (TICKET-UI-0004, TICKET-FR-0006, GENERAL-FR-0005; feature; high)
  - `ticket-forms.browser.test.tsx › without its time is refused, and an emptied one is removed`
- [x] After a failed save, the date-time and the chosen offset are still there, and saving again sends the same moment. (TICKET-UI-0002, TICKET-UI-0004, GENERAL-FR-0005; feature; medium)
  - `ticket-forms.browser.test.tsx › is not sent while it does not exist or can mean two moments`
- [x] An empty form or a changed time zone does not count as unsaved, and an unfinished date-time or another offset does. (WORKSPACE-UI-0007, TICKET-UI-0002, TICKET-UI-0004, GENERAL-FR-0005; feature; medium)
  - `ticket-editor.browser.test.tsx › a new Ticket is unsaved once something is entered`
  - `ticket-editor.browser.test.tsx › a date-time is unsaved once it is entered differently, finished or not, but not in another zone`
  - `ticket-editor.browser.test.tsx › the other offset of a date-time that occurs twice is unsaved`
- [x] Typing a date and a time that occurs twice key by key keeps every key in each supported browser. (TICKET-UI-0002, GENERAL-FR-0005; feature; medium)
  - `date-time-input.browser.test.tsx › keeps every key while a date and a time are typed`
- [x] Typing or stepping the seconds of a stored time changes only the seconds, also when they pass through zero. (TICKET-UI-0004, TICKET-FIELD-UI-0001, GENERAL-FR-0005; feature; medium)
  - `date-time-input.browser.test.tsx › keeps the hour and minute while %s is typed as seconds`
- [ ] Clearing one part of a stored date or time, such as the month, and typing it again changes only that part in each supported browser. (TICKET-UI-0004, TICKET-FIELD-UI-0001, GENERAL-FR-0005; feature; medium)
- [x] A date of which only a part is typed is refused and not taken for no value. (TICKET-UI-0002, TICKET-UI-0004, GENERAL-FR-0005; feature; medium)
  - `date-time-input.browser.test.tsx › does not take a date of which only a part is typed for no value`
- [x] A stored date-time that is cleared part by part with the keyboard counts as removed at the last part, before the input is left. (TICKET-UI-0004, GENERAL-FR-0005; feature; low)
  - `date-time-input.browser.test.tsx › removes a stored value as soon as its last part is cleared, before the input is left`
- [ ] Enter pressed in the input whose last part was just cleared saves the form with the date-time removed, in each supported browser. (TICKET-UI-0004, GENERAL-FR-0005; feature; low)
- [x] A date-time after the end of the year 9999 in UTC is explained and not sent; the last minute before it is. (TICKET-UI-0002, GENERAL-FR-0005; feature; low)
  - `ticket-forms.browser.test.tsx › after the last moment that the server can read is not sent`
- [x] The time zone, limits and explanation are read out with their field. (TICKET-UI-0002, TICKET-UI-0004, GENERAL-FR-0005; feature; medium)
  - `date-time-input.browser.test.tsx › explains a time that does not exist`
  - `date-time-input.browser.test.tsx › states its limits, each with the offset of its own date`
  - `date-time-input.browser.test.tsx › refuses a date without a time and allows no value at all`
- [x] The offset of a repeated time can be chosen with the keyboard alone, and the choice is read out with its field. (TICKET-UI-0002, TICKET-UI-0004, GENERAL-FR-0005; feature; low)
  - `date-time-input.browser.test.tsx › lets the keyboard choose which of two moments is meant`
- [ ] The forms with a date-time, an explanation, a choice of offset and locked fields look as approved, also on a phone. (TICKET-UI-0002, TICKET-UI-0004, GENERAL-FR-0005; visual; medium)
- [ ] The longest time zone name fits beside a date-time on a phone. (TICKET-UI-0002, TICKET-UI-0004, GENERAL-FR-0005; visual; low)
- [x] After a time zone is chosen in Account, a date-time entered in a Ticket is stored as that moment, reads the same after a reload, and shows the same moment to a User in another time zone. (TICKET-UI-0002, GENERAL-FR-0004, GENERAL-FR-0005; e2e; high)
  - `time-zone.spec.ts › are entered in the time zone of one account and read in the time zone of another`

## Ticket history

- [x] Event times and date-time values are in the account's time zone, and a date stays. (TICKET-UI-0005, GENERAL-FR-0004; feature; medium)
  - `screens.browser.test.tsx › history shows each time in the account's time zone and leaves a date alone`
- [x] Missing, empty, zero and false read differently. (TICKET-UI-0005; unit; medium)
  - `ticket-history-model.test.ts › keeps absent values distinct from empty text, zero and false`
- [x] Long text shows a diff, and text that is too large shows both values. (TICKET-UI-0005; unit; low)
  - `ticket-history-model.test.ts › shows multiline or long text as a diff and short values as before and after`
  - `ticket-history-model.test.ts › refuses to compare oversized inputs`
- [ ] Changing the page closes the open event, and empty, denied and failed read differently. (TICKET-UI-0005; feature; medium)

## Ticket discussions

- [x] A new discussion opens after it is created, and a refused one keeps its text and says why. (TICKET-UI-0006; feature; high)
  - `ticket-discussions.browser.test.tsx › an empty Ticket invites the first discussion, which opens once it is created`
- [x] A discussion and its comment are there after a reload. (TICKET-FR-0008, TICKET-FR-0009; e2e; high)
  - `discussions.spec.ts › keeps a discussion and its comment for the next visit`
- [x] A new comment is shown on its page, and a refused one keeps its text. (TICKET-UI-0006; feature; high)
  - `ticket-discussions.browser.test.tsx › a new comment is shown on its page, and a refused one keeps its text`
- [x] An unsent comment survives tabs and views and is dropped only when confirmed. (TICKET-UI-0006; feature; high)
  - `ticket-discussions.browser.test.tsx › an unsent comment survives other views and is dropped only when confirmed`
- [x] An unsent discussion survives editing the Ticket, and leaving the page asks. (TICKET-UI-0006; feature; high)
  - `ticket-editor.browser.test.tsx › a discussion sent before editing the Ticket is kept, sent once and opened`
- [x] A text that is being sent cannot be sent again after leaving and coming back. (TICKET-UI-0006; feature; high)
  - `ticket-discussions.browser.test.tsx › a comment is sent once, and its answer is shown after coming back`
  - `ticket-editor.browser.test.tsx › a discussion sent before editing the Ticket is kept, sent once and opened`
- [x] A double click on the button that sends a text sends it once. (TICKET-UI-0006; feature; high)
  - `ticket-discussions.browser.test.tsx › a comment is sent once, and its answer is shown after coming back`
- [x] A late answer leaves a text alone that was entered meanwhile. (TICKET-UI-0006; feature; high)
  - `ticket-discussions.browser.test.tsx › a late answer clears only the text that was sent`
- [x] A comment refused after the user left and came back says why. (TICKET-UI-0006; feature; high)
  - `ticket-discussions.browser.test.tsx › a refusal is explained to a user who left while the comment was sent`
- [x] A comment confirmed after the user left and came back is shown on its page. (TICKET-UI-0006; feature; medium)
  - `ticket-discussions.browser.test.tsx › a comment is sent once, and its answer is shown after coming back`
- [ ] A confirmed comment is shown when somebody else comments right after it, and when the discussion cannot be loaded again. (TICKET-UI-0006; feature; medium)
- [ ] A comment confirmed while the list is shown updates its count and order there. (TICKET-UI-0006; feature; low)
- [x] A discussion confirmed after the user edited the Ticket opens, and no sent text stays in the form. (TICKET-UI-0006; feature; high)
  - `ticket-editor.browser.test.tsx › a discussion sent before editing the Ticket is kept, sent once and opened`
- [x] A blank description and a too long title or comment name the field, or the limit, before anything is sent. (TICKET-UI-0006; feature; medium)
  - `ticket-discussions.browser.test.tsx › an empty Ticket invites the first discussion, which opens once it is created`
  - `ticket-discussions.browser.test.tsx › too long texts name the field and the limit before they are sent`
- [ ] A blank title, a blank comment and a too long description do the same. (TICKET-UI-0006; feature; low)
- [x] The list and the comments show 20 per page, and the next page can be reached. (TICKET-UI-0006; feature; medium)
  - `ticket-discussions.browser.test.tsx › the next page of discussions is reached without losing focus`
  - `ticket-discussions.browser.test.tsx › a new comment is shown on its page, and a refused one keeps its text`
- [x] The list tells failed from denied, and a retry loads it. (TICKET-UI-0006; feature; medium)
  - `ticket-discussions.browser.test.tsx › a failed load offers a retry, and a refused one says that there is no access`
- [x] Comments that may not be read say so. (TICKET-UI-0006; feature; medium)
  - `ticket-discussions.browser.test.tsx › a failed load offers a retry, and a refused one says that there is no access`
- [x] When a comment is confirmed while the question about unsaved changes is open, the focus stays in the question. (TICKET-UI-0006, WORKSPACE-UI-0007; feature; medium)
  - `ticket-discussions.browser.test.tsx › an answer that arrives behind an open question leaves the focus in the question`
- [x] When a discussion is confirmed while the question about unsaved changes is open, the focus stays in the question. (TICKET-UI-0006, WORKSPACE-UI-0007; feature; medium)
  - `ticket-discussions.browser.test.tsx › an answer that arrives behind an open question leaves the focus in the question`
- [x] After a discarded draft, the focus is on the heading of the list or on Write a comment. (TICKET-UI-0006; feature; medium)
  - `ticket-discussions.browser.test.tsx › too long texts name the field and the limit before they are sent`
  - `ticket-discussions.browser.test.tsx › an unsent comment survives other views and is dropped only when confirmed`
- [ ] An open discussion tells failed from denied, and comments that failed to load offer a retry. (TICKET-UI-0006; feature; medium)
- [x] The last activity in the list, the start of a discussion and each comment show their time in the account's time zone with its offset. (TICKET-UI-0006, GENERAL-FR-0004; feature; medium)
  - `screens.browser.test.tsx › Ticket discussions show when each was started, last active and commented on`

## Ticket Types

- [x] Both administration lists start from their defaults on every visit and log no error. (TICKET-TYPE-UI-0001; feature; medium)
  - `administration-table.browser.test.tsx › list drops its filter and sorting when it is left, and reports no console error`
- [x] Retiring asks first, and Cancel changes nothing. (TICKET-TYPE-UI-0001; e2e; high)
  - `lifecycle.spec.ts › manages a Ticket Type lifecycle and preserves existing Tickets`
- [x] A wide-gamut color is kept until the manager chooses another. (TICKET-TYPE-UI-0001; e2e; low)
  - `appearance.spec.ts › validates and persists Type appearance without replacing its Template or Ticket`
- [x] Creating needs a key and a name, a refusal keeps both, and the next attempt opens the new Type. (TICKET-TYPE-UI-0001; feature; medium)
  - `administration-forms.browser.test.tsx › a refusal keeps the entries, and the next attempt opens the new Type`
- [x] A chosen Field that is not usable blocks creation. (TICKET-TYPE-UI-0001; feature; medium)
  - `administration-forms.browser.test.tsx › a chosen Field that is not usable blocks creation`
- [x] Saving sends only what changed, and Cancel then returns to the values saved last. (TICKET-TYPE-UI-0001; feature; medium)
  - `administration-forms.browser.test.tsx › saves only what changed and compares later edits with the saved values`
- [x] Clicking Confirm retirement twice sends one change, and the page then shows the result of that change. (TICKET-TYPE-UI-0001; feature; medium)
  - `administration-forms.browser.test.tsx › retirement is sent only after it is confirmed`
- [x] Leaving without saving asks first and keeps the stored appearance. (TICKET-TYPE-AC-0001; feature; medium)
  - `administration-forms.browser.test.tsx › resetting the appearance chooses the defaults without saving them`
- [x] After the appearance is saved, the form still shows the saved color and icon. (TICKET-TYPE-UI-0001; feature; medium)
  - `administration-forms.browser.test.tsx › appearance is saved on its own, and a refusal keeps the choice`
- [x] Choosing another color or icon, or Reset appearance, removes the message of the save before. (TICKET-TYPE-UI-0001; feature; low)
  - `administration-forms.browser.test.tsx › appearance is saved on its own, and a refusal keeps the choice`
- [x] A refused change of name or appearance keeps the input and claims no success. (TICKET-TYPE-AC-0002; feature; high)
  - `administration-forms.browser.test.tsx › a refused change keeps the entry, and an edit clears the message`
  - `administration-forms.browser.test.tsx › appearance is saved on its own, and a refusal keeps the choice`
- [x] A refused retirement keeps Retired chosen, claims no success and asks again on the next attempt. (TICKET-TYPE-AC-0002; feature; medium)
  - `administration-forms.browser.test.tsx › a refused retirement keeps the choice and asks again`
- [x] Without a network connection, creating or saving a Type says that it failed, keeps the input and lets the user cancel. Nothing is sent later. (TICKET-TYPE-AC-0002, WORKSPACE-UI-0007; feature; high)
  - `offline-save.browser.test.tsx › a save without a connection fails at once and is not sent later`
  - `query-client.test.ts › does not hold a save back until the connection returns`
- [ ] Switching between General and Templates keeps unsaved changes. (TICKET-TYPE-UI-0001; feature; medium)
- [ ] After a rename, retirement or new color, the list and the Create ticket form show the new state. (TICKET-TYPE-AC-0005; feature; medium)

## Fields and Templates

- [x] Registering, relabeling and archiving work, and a taken key keeps the input. (TICKET-FIELD-UI-0001; e2e; medium)
  - `registration.spec.ts › Registers a field and renames it without changing identity or type`
- [x] Creating needs a key, a label and a data type, and a refusal keeps them for the next attempt. (TICKET-FIELD-UI-0001; feature; medium)
  - `administration-forms.browser.test.tsx › a Field needs a key, a label and a data type, and a refusal keeps them`
- [x] A refused label keeps the input, and after a save Cancel returns to the label saved last. (TICKET-FIELD-UI-0001; feature; medium)
  - `administration-forms.browser.test.tsx › renaming sends the changed label and starts again from the saved one`
- [x] An empty English label cannot be saved. (TICKET-FIELD-UI-0001; feature; low)
  - `administration-forms.browser.test.tsx › renaming sends the changed label and starts again from the saved one`
- [x] After a Field is created, another click before its page opens sends nothing. (TICKET-FIELD-UI-0001; feature; low)
  - `leave-while-saving.browser.test.tsx › sends it once, also while the next page is still opening`
- [x] A stale draft is kept, reviewed against the new version and activated only after a confirmation. (TICKET-FIELD-UI-0001; e2e; high)
  - `template-versions.spec.ts › activates field rules without rewriting Tickets and requires review after a stale activation`
- [x] An archived member blocks activation until it is removed. (TICKET-FIELD-UI-0001; e2e; medium)
  - `template-versions.spec.ts › blocks archived field activation and preserves a retired type`
- [x] A version shows its times and date-time limits in the account's time zone, and a date limit stays. (TICKET-FIELD-UI-0001, GENERAL-FR-0004; feature; medium)
  - `screens.browser.test.tsx › a Template version shows its times and its DATETIME limits, and keeps DATE limits`
- [x] The list of versions shows the day of the account's time zone. (TICKET-FIELD-UI-0001, GENERAL-FR-0004; feature; low)
  - `screens.browser.test.tsx › the list of Template versions shows the date of each activation`
- [x] The review before an activation shows date-time limits in the account's time zone, before and after. (TICKET-FIELD-UI-0001, GENERAL-FR-0004; feature; medium)
  - `screens.browser.test.tsx › the review of a Template shows the DATETIME limits before and after, and an incomplete one as typed`
- [x] The comparison with a newer version stays readable while a date-time limit is typed. (TICKET-FIELD-UI-0001, GENERAL-FR-0004; feature; medium)
  - `screens.browser.test.tsx › the review of a Template shows the DATETIME limits before and after, and an incomplete one as typed`
- [x] The review lists each changed language, rule and option. (TICKET-FIELD-UI-0001; unit; medium)
  - `ticket-template-management-model.test.ts › reports each changed language, rule and bound but not number formatting`
- [ ] An activation whose answer is lost shows the version that is active now and does not activate twice. (TICKET-FIELD-UI-0001; feature; high)
- [ ] Archiving with unsaved labels archives only, and a second click sends nothing. (TICKET-FIELD-UI-0001; feature; medium)
- [ ] In Translations, Cancel, Escape and Close drop only the edits of the panel, Done keeps them, and focus returns. (TICKET-FIELD-UI-0002; feature; medium)

## Date and time limits in a Template

- [x] A manager enters the minimum and maximum of a date-time in the account's time zone, and the new version holds these moments, while a DATE limit stays the date that was entered. (TICKET-FIELD-UI-0001, GENERAL-FR-0005; feature; high)
  - `template-limits.browser.test.tsx › are entered, reviewed and stored in the time zone of the account`
- [x] The first Template of a new Type takes its date-time limits the same way. (TICKET-TYPE-UI-0001, TICKET-FIELD-UI-0001, GENERAL-FR-0005; feature; medium)
  - `template-limits.browser.test.tsx › work the same in the first Template of a new Type, and an emptied one is removed`
- [x] A new version keeps every date-time limit that was not touched exactly, also with seconds and fractions of a second. (TICKET-FIELD-UI-0001, GENERAL-FR-0005, TICKET-FIELD-BR-0002; feature; high)
  - `template-limits.browser.test.tsx › are entered, reviewed and stored in the time zone of the account`
  - `template-limits.browser.test.tsx › keep a stored limit exactly when the same moment is entered again`
- [x] The editor and its review keep one time zone for every limit when the account's time zone changes. (TICKET-FIELD-UI-0001, GENERAL-FR-0005; feature; high)
  - `template-limits.browser.test.tsx › keep one time zone when the account changes, also in the review`
- [ ] The comparison with a newer version keeps that time zone as well. (TICKET-FIELD-UI-0001, GENERAL-FR-0005; feature; low)
- [x] A limit without a time, that does not exist or lacks its offset marks the Field and blocks the review, and is still there after another Field was opened. (TICKET-TYPE-UI-0001, TICKET-FIELD-UI-0001, GENERAL-FR-0005; feature; medium)
  - `template-limits.browser.test.tsx › block the review while one is unfinished, and keep it while another Field is edited`
- [x] A limit of which only a part is typed, such as a date without its year, blocks the review after another Field was opened, and does not count as no limit. (TICKET-FIELD-UI-0001, GENERAL-FR-0005; feature; medium)
  - `template-limits.browser.test.tsx › block the review while only a part of one is typed`
- [x] Such a limit also blocks the review when the sheet was closed with Escape. (TICKET-FIELD-UI-0001, GENERAL-FR-0005; feature; medium)
  - `template-limits.browser.test.tsx › block the review while only a part of one is typed`
- [x] An unfinished limit says what is missing when its Field is opened again. (TICKET-FIELD-UI-0001, GENERAL-FR-0005; feature; low)
  - `template-limits.browser.test.tsx › block the review while one is unfinished, and keep it while another Field is edited`
- [x] When the time zone cannot be read, date-time limits are locked, and a version with other changes keeps them. (TICKET-FIELD-UI-0001, GENERAL-FR-0005; feature; high)
  - `template-limits.browser.test.tsx › stay as they are while the time zone cannot be read`
- [x] A minimum may equal the maximum but not be later, compared as moments, also inside a repeated hour. (TICKET-FIELD-UI-0001, GENERAL-FR-0005, TICKET-FIELD-BR-0002; feature; medium)
  - `template-limits.browser.test.tsx › refuse a minimum after the maximum, but not the same moment`
- [x] A date-time limit entered again as the same moment is no change, and its other offset is one. (TICKET-FIELD-UI-0001, GENERAL-FR-0005; unit; medium)
  - `local-date-time.test.ts › the same moment in another precision or offset is the same entry`
  - `template-limits.browser.test.tsx › keep a stored limit exactly when the same moment is entered again`
- [x] Clearing a date-time limit removes it from the new version, and a date without a time does not. (TICKET-FIELD-UI-0001, GENERAL-FR-0005; feature; medium)
  - `template-limits.browser.test.tsx › work the same in the first Template of a new Type, and an emptied one is removed`
  - `template-limits.browser.test.tsx › block the review while one is unfinished, and keep it while another Field is edited`
- [ ] The editor with date-time limits looks as approved beside the list and in the sheet on a phone. (TICKET-FIELD-UI-0001, GENERAL-FR-0005; visual; medium)

## Comment editing, deletion and ordering on screen

- [ ] A User edits a comment, sees it marked as edited, reads the difference, deletes it, sees the tombstone and restores it, and all of it is there after a reload. (TICKET-FR-0013, TICKET-FR-0014; e2e; high)
- [ ] Edit, Delete, Restore and revision history are offered only to those who may use them on that comment. (TICKET-UI-0007; feature; high)
- [x] A refused save of an edit keeps the entered text and says that it was not saved. (TICKET-UI-0007; feature; high)
  - `ticket-discussions.browser.test.tsx › an edited comment is marked and shows what changed`
- [ ] A failed or out-of-date edit keeps the entered text and says why, and an edit is sent once, also after leaving and coming back. (TICKET-UI-0006; feature; high)
- [ ] An unsent edit survives tabs, views and editing the Ticket, and cancelling or leaving the page asks before it is lost. (TICKET-UI-0006; feature; high)
- [x] Delete asks for confirmation, a cancelled delete sends nothing, and a confirmed one shows the tombstone without the text until it is restored. (TICKET-UI-0007; feature; high)
  - `ticket-discussions.browser.test.tsx › a comment is deleted once confirmed, and restored`
- [ ] A refused or failed delete or restore leaves the comment as it was and says so. (TICKET-UI-0007; feature; high)
- [ ] After a delete the text and its revisions are gone from the screen, also from an open history, after changing order or page and after coming back. (TICKET-FR-0014; feature; high)
- [ ] A tombstone past its deadline offers no Restore, and a Restore pressed on a page opened earlier is explained and leaves the tombstone. (TICKET-FR-0015; feature; high)
- [ ] The edited mark has a name for assistive technology, works with the keyboard, shows the last edit time in the account's time zone, and history returns the focus to it. (TICKET-UI-0007, GENERAL-FR-0004; feature; medium)
- [ ] Tombstone, edit and history texts appear in every interface language. (GENERAL-FR-0002; unit; low)
- [ ] Revision history shows Markdown and HTML in a comment safely, without running or loading anything from it. (TICKET-UI-0007; feature; high)
- [x] A temporary comment order reorders across all pages, saves nothing to the account and is gone when the discussion is opened again. (TICKET-FR-0012; feature; high)
  - `ticket-discussions.browser.test.tsx › a temporary order reorders all pages, saves nothing and ends with the discussion`
- [ ] The order controls of the list and of a discussion start from a saved oldest first, the list reorders across all pages at once, and neither writes to the address or the browser. (TICKET-FR-0012; feature; high)
- [ ] A temporary order is gone after a reload, after leaving the Ticket and, for comments, after switching discussions, and the two controls never affect each other. (TICKET-FR-0012; component; medium)
- [x] A save refused because somebody deleted the comment meanwhile keeps the entered text readable and says why. (TICKET-UI-0007; feature; high)
  - `ticket-discussions.browser.test.tsx › an edit of a comment deleted meanwhile is kept and explained`
- [ ] When the comment changed after editing began, its current text is shown before a save can replace it. (TICKET-UI-0007; feature; high)
- [x] The retention field in Settings does not send an invalid number, saves a valid one, and is absent for whoever may not read it. (TICKET-FR-0015; feature; medium)
  - `comment-settings.browser.test.tsx › the retention setting takes whole days and is hidden from those who may not read it`
- [ ] With newest first, a confirmed comment is shown on the page that holds it, and an unsent text survives a change of order. (TICKET-UI-0006; feature; high)
